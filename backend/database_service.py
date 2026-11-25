"""Postgres-backed application data layer.

The class keeps its historical name (`DatabaseService`) so the rest of the app
does not need to change imports. Authentication is handled by Better Auth in the
Next.js frontend; this module only verifies Better Auth session cookies against
the shared Postgres database and stores application data.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import threading
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from urllib.parse import unquote

from dotenv import load_dotenv

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BASE_DIR, '.env'))

try:
    import psycopg2
    from psycopg2.extras import RealDictCursor
    from psycopg2.pool import ThreadedConnectionPool
    PSYCOPG_IMPORT_ERROR = None
except Exception as exc:  # pragma: no cover - depends on environment
    psycopg2 = None
    RealDictCursor = None
    ThreadedConnectionPool = None
    PSYCOPG_IMPORT_ERROR = str(exc)


mock_data = {
    'users': {},
    'images': {},
    'generations': {},
    'credit_transactions': {},
    'legal_consents': {},
    'user_templates': {},
    'sessions': {},
}


def _new_id(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex}"


class DatabaseService:
    """Backward-compatible service name; now backed by Postgres."""

    USERS_TABLE = os.getenv('POSTGRES_USERS_TABLE', 'users')
    IMAGES_TABLE = os.getenv('POSTGRES_IMAGES_TABLE', 'images')
    GENERATIONS_TABLE = os.getenv('POSTGRES_GENERATIONS_TABLE', 'generations')
    CREDIT_TRANSACTIONS_TABLE = os.getenv('POSTGRES_CREDIT_TRANSACTIONS_TABLE', 'credit_transactions')
    LEGAL_CONSENTS_TABLE = os.getenv('POSTGRES_LEGAL_CONSENTS_TABLE', 'legal_consents')
    USER_TEMPLATES_TABLE = os.getenv('POSTGRES_USER_TEMPLATES_TABLE', 'user_templates')

    DEMO_IMAGE_LIMIT = int(os.getenv('DEMO_IMAGE_LIMIT', '0'))
    DEFAULT_DEMO_CREDITS = int(os.getenv('DEFAULT_DEMO_CREDITS', '3'))
    BETTER_AUTH_SECRET = os.getenv('BETTER_AUTH_SECRET', '')

    _config_warning_logged = False
    _pool: Optional[Any] = None
    _pool_url: Optional[str] = None
    _pool_lock = threading.Lock()

    @staticmethod
    def _is_dev_or_test() -> bool:
        env = (os.getenv('ENVIRONMENT') or '').strip().lower()
        return env in {'development', 'test'} or bool(os.getenv('PYTEST_CURRENT_TEST'))

    @staticmethod
    def _now_iso() -> str:
        return datetime.now().isoformat()

    @staticmethod
    def _log_schema_hint(error: Exception) -> None:
        text = str(error).lower()
        if 'relation' in text and 'does not exist' in text:
            print(
                'Postgres schema is missing. Run backend/postgres_schema.sql on your database.'
            )

    @staticmethod
    def _database_url() -> Optional[str]:
        return (os.getenv('DATABASE_URL') or os.getenv('POSTGRES_URL') or '').strip() or None

    @staticmethod
    def _get_pool(url: str) -> Any:
        with DatabaseService._pool_lock:
            if DatabaseService._pool is None or DatabaseService._pool_url != url:
                if DatabaseService._pool is not None:
                    try:
                        DatabaseService._pool.closeall()
                    except Exception:
                        pass
                min_conn = int(os.getenv('PG_POOL_MIN', '1'))
                max_conn = int(os.getenv('PG_POOL_MAX', '10'))
                DatabaseService._pool = ThreadedConnectionPool(min_conn, max_conn, dsn=url)
                DatabaseService._pool_url = url
            return DatabaseService._pool

    @staticmethod
    @contextmanager
    def _connection():
        url = DatabaseService._database_url()
        if not url or psycopg2 is None or ThreadedConnectionPool is None:
            if not DatabaseService._is_dev_or_test():
                raise RuntimeError(
                    'DATABASE_URL and psycopg2 are required outside development/test environments.'
                )
            yield None
            return

        pool = DatabaseService._get_pool(url)
        conn = pool.getconn()
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            pool.putconn(conn)

    @staticmethod
    def _doc(row: Dict[str, Any]) -> Dict[str, Any]:
        data = row.get('data') or {}
        result = dict(data)
        if row.get('id'):
            result['id'] = row['id']
        return result

    # ------------------------------------------------------------------
    # Authentication
    # ------------------------------------------------------------------
    @staticmethod
    def _decode_session_token(cookie_value: str) -> Optional[str]:
        """Verify Better Auth's signed session cookie and return the raw token."""
        if not cookie_value:
            return None
        secret = DatabaseService.BETTER_AUTH_SECRET
        if not secret:
            print('Cannot verify session: BETTER_AUTH_SECRET is not configured')
            return None
        try:
            decoded = unquote(cookie_value)
            parts = decoded.split('.', 1)
            if len(parts) != 2:
                return None
            token, signature = parts
            signature_bytes = base64.urlsafe_b64decode(
                unquote(signature) + '=' * (-len(unquote(signature)) % 4)
            )
            expected = hmac.new(
                secret.encode('utf-8'), token.encode('utf-8'), hashlib.sha256
            ).digest()
            if not hmac.compare_digest(expected, signature_bytes):
                return None
            return token
        except Exception as exc:
            print(f'Error verifying session cookie signature: {exc}')
            return None

    @staticmethod
    def create_mock_session(user_id: str) -> str:
        """Create a signed session cookie for in-memory dev/test mode."""
        token = _new_id('sess')
        mock_data['sessions'][token] = user_id
        secret = DatabaseService.BETTER_AUTH_SECRET or 'dev-only-secret'
        signature = base64.urlsafe_b64encode(
            hmac.new(secret.encode('utf-8'), token.encode('utf-8'), hashlib.sha256).digest()
        ).decode('utf-8').rstrip('=')
        return f'{token}.{signature}'

    @staticmethod
    def verify_session_token(token: str) -> Optional[Dict[str, Any]]:
        """Verify a Better Auth session cookie value and return the current user."""
        session_token = DatabaseService._decode_session_token(token)
        if not session_token:
            return None

        with DatabaseService._connection() as conn:
            if conn is None:
                # In-memory mode (no DATABASE_URL): useful for local dev/tests.
                user_id = mock_data['sessions'].get(session_token)
                if not user_id:
                    return None
                user = mock_data['users'].get(user_id) or {}
                return {
                    'uid': user_id,
                    'email': user.get('email') or '',
                    'name': user.get('name') or user.get('email') or 'Pixoshot user',
                    'picture': user.get('avatar'),
                }
            try:
                with conn.cursor(cursor_factory=RealDictCursor) as cur:
                    cur.execute(
                        '''
                        SELECT s."userId", s."expiresAt", u.email, u.name, u.image
                        FROM session s
                        JOIN "user" u ON u.id = s."userId"
                        WHERE s.token = %s
                        LIMIT 1
                        ''',
                        (session_token,),
                    )
                    row = cur.fetchone()
                    if not row:
                        return None
                    expires_at = row.get('expiresAt')
                    if expires_at:
                        if expires_at.tzinfo is None:
                            expires_at = expires_at.replace(tzinfo=timezone.utc)
                        if expires_at < datetime.now(timezone.utc):
                            return None
                    return {
                        'uid': row['userId'],
                        'email': row.get('email') or '',
                        'name': row.get('name') or row.get('email') or 'Pixoshot user',
                        'picture': row.get('image'),
                    }
            except Exception as exc:
                print(f'Error verifying session: {exc}')
                DatabaseService._log_schema_hint(exc)
                return None

    # ------------------------------------------------------------------
    # Users
    # ------------------------------------------------------------------
    @staticmethod
    def create_user(user_id: str, user_data: Dict[str, Any]) -> Dict[str, Any]:
        user_doc = {
            'id': user_id,
            'name': user_data.get('name', ''),
            'email': user_data.get('email', ''),
            'avatar': user_data.get('picture', ''),
            'imagesGenerated': 0,
            'demoLimit': DatabaseService.DEMO_IMAGE_LIMIT,
            'creditsBalance': DatabaseService.DEFAULT_DEMO_CREDITS,
            'lastResetDate': datetime.now().strftime('%Y-%m-%d'),
            'createdAt': DatabaseService._now_iso(),
            'updatedAt': DatabaseService._now_iso(),
        }

        with DatabaseService._connection() as conn:
            if conn is None:
                if user_id not in mock_data['users']:
                    mock_data['users'][user_id] = user_doc
                return mock_data['users'][user_id]
            try:
                with conn.cursor() as cur:
                    cur.execute(
                        f'''
                        INSERT INTO {DatabaseService.USERS_TABLE} (id, email, data, "createdAt")
                        VALUES (%s, %s, %s::jsonb, NOW())
                        ON CONFLICT (id) DO NOTHING
                        ''',
                        (user_id, user_doc.get('email'), json.dumps(user_doc)),
                    )
                return DatabaseService.get_user(user_id) or user_doc
            except Exception as exc:
                print(f'Error creating user: {exc}')
                DatabaseService._log_schema_hint(exc)
                raise

    @staticmethod
    def get_user(user_id: str) -> Optional[Dict[str, Any]]:
        with DatabaseService._connection() as conn:
            if conn is None:
                return mock_data['users'].get(user_id)
            try:
                with conn.cursor(cursor_factory=RealDictCursor) as cur:
                    cur.execute(
                        f'SELECT id, data FROM {DatabaseService.USERS_TABLE} WHERE id = %s LIMIT 1',
                        (user_id,),
                    )
                    row = cur.fetchone()
                    return DatabaseService._doc(row) if row else None
            except Exception as exc:
                print(f'Error getting user: {exc}')
                DatabaseService._log_schema_hint(exc)
                return None

    @staticmethod
    def _patch_user(user_id: str, patch: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        patch = {**patch, 'updatedAt': DatabaseService._now_iso()}
        with DatabaseService._connection() as conn:
            if conn is None:
                user = mock_data['users'].get(user_id)
                if user:
                    user.update(patch)
                return user
            try:
                with conn.cursor(cursor_factory=RealDictCursor) as cur:
                    cur.execute(
                        f'''
                        UPDATE {DatabaseService.USERS_TABLE}
                        SET data = data || %s::jsonb
                        WHERE id = %s
                        RETURNING id, data
                        ''',
                        (json.dumps(patch), user_id),
                    )
                    row = cur.fetchone()
                    return DatabaseService._doc(row) if row else None
            except Exception as exc:
                print(f'Error updating user: {exc}')
                DatabaseService._log_schema_hint(exc)
                return None

    @staticmethod
    def update_user_generation_count(user_id: str) -> Optional[Dict[str, Any]]:
        user = DatabaseService.get_user(user_id)
        if not user:
            return None
        return DatabaseService._patch_user(
            user_id,
            {
                'imagesGenerated': int(user.get('imagesGenerated', 0) or 0) + 1,
                'lastResetDate': datetime.now().strftime('%Y-%m-%d'),
                'demoLimit': DatabaseService.DEMO_IMAGE_LIMIT,
            },
        )

    @staticmethod
    def can_user_generate(user_id: str) -> bool:
        user = DatabaseService.get_user(user_id)
        return bool(user and int(user.get('creditsBalance', 0) or 0) > 0)

    @staticmethod
    def get_user_credit_balance(user_id: str) -> int:
        user = DatabaseService.get_user(user_id)
        return int(user.get('creditsBalance', 0) or 0) if user else 0

    @staticmethod
    def add_user_credits(
        user_id: str,
        credits: int,
        source: str = 'manual',
        transaction_id: Optional[str] = None,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        if credits <= 0:
            raise ValueError('credits must be greater than zero')

        with DatabaseService._connection() as conn:
            if conn is None:
                user = mock_data['users'].get(user_id)
                if not user:
                    raise ValueError('User not found')
                current = int(user.get('creditsBalance', 0) or 0)
                if transaction_id and transaction_id in mock_data['credit_transactions']:
                    return {
                        'success': True,
                        'creditsBalance': current,
                        'transaction': mock_data['credit_transactions'][transaction_id],
                        'deduplicated': True,
                    }
                new_balance = current + credits
                user['creditsBalance'] = new_balance
                user['updatedAt'] = DatabaseService._now_iso()
                tx_key = transaction_id or _new_id('tx')
                tx_doc = {
                    'id': tx_key,
                    'userId': user_id,
                    'credits': credits,
                    'balanceAfter': new_balance,
                    'source': source,
                    'transactionId': transaction_id,
                    'metadata': metadata or {},
                    'createdAt': DatabaseService._now_iso(),
                }
                mock_data['credit_transactions'][tx_key] = tx_doc
                return {'success': True, 'creditsBalance': new_balance, 'transaction': tx_doc}

            try:
                with conn.cursor(cursor_factory=RealDictCursor) as cur:
                    if transaction_id:
                        cur.execute(
                            f'''
                            SELECT id, data FROM {DatabaseService.CREDIT_TRANSACTIONS_TABLE}
                            WHERE "transactionId" = %s LIMIT 1
                            ''',
                            (transaction_id,),
                        )
                        existing = cur.fetchone()
                        if existing:
                            user_row = cur.execute(
                                f'SELECT data FROM {DatabaseService.USERS_TABLE} WHERE id = %s',
                                (user_id,),
                            )
                            balance = int((user_row.fetchone() or {}).get('data', {}).get('creditsBalance', 0) or 0)
                            return {
                                'success': True,
                                'creditsBalance': balance,
                                'transaction': DatabaseService._doc(existing),
                                'deduplicated': True,
                            }

                    cur.execute(
                        f'SELECT data FROM {DatabaseService.USERS_TABLE} WHERE id = %s FOR UPDATE',
                        (user_id,),
                    )
                    row = cur.fetchone()
                    if not row:
                        raise ValueError('User not found')
                    balance = int(row['data'].get('creditsBalance', 0) or 0)
                    new_balance = balance + credits
                    updated = {**row['data'], 'creditsBalance': new_balance, 'updatedAt': DatabaseService._now_iso()}
                    cur.execute(
                        f'UPDATE {DatabaseService.USERS_TABLE} SET data = %s::jsonb WHERE id = %s',
                        (json.dumps(updated), user_id),
                    )

                    tx_id = _new_id('tx')
                    tx_doc = {
                        'userId': user_id,
                        'credits': credits,
                        'balanceAfter': new_balance,
                        'source': source,
                        'transactionId': transaction_id,
                        'metadata': metadata or {},
                        'createdAt': DatabaseService._now_iso(),
                    }
                    cur.execute(
                        f'''
                        INSERT INTO {DatabaseService.CREDIT_TRANSACTIONS_TABLE}
                            (id, "transactionId", "userId", data, "createdAt")
                        VALUES (%s, %s, %s, %s::jsonb, NOW())
                        RETURNING id, data
                        ''',
                        (tx_id, transaction_id, user_id, json.dumps(tx_doc)),
                    )
                    inserted = cur.fetchone()
                    return {
                        'success': True,
                        'creditsBalance': new_balance,
                        'transaction': DatabaseService._doc(inserted) if inserted else {**tx_doc, 'id': tx_id},
                    }
            except Exception as exc:
                print(f'Error adding credits: {exc}')
                DatabaseService._log_schema_hint(exc)
                raise

    @staticmethod
    def consume_user_credits(user_id: str, credits: int, source: str = 'generation') -> Dict[str, Any]:
        if credits <= 0:
            raise ValueError('credits must be greater than zero')

        with DatabaseService._connection() as conn:
            if conn is None:
                user = mock_data['users'].get(user_id)
                if not user:
                    raise ValueError('User not found')
                balance = int(user.get('creditsBalance', 0) or 0)
                if balance < credits:
                    return {'success': False, 'creditsBalance': balance}
                new_balance = balance - credits
                user['creditsBalance'] = new_balance
                user['updatedAt'] = DatabaseService._now_iso()
                tx_id = _new_id('tx')
                mock_data['credit_transactions'][tx_id] = {
                    'id': tx_id,
                    'userId': user_id,
                    'credits': -credits,
                    'balanceAfter': new_balance,
                    'source': source,
                    'transactionId': None,
                    'metadata': {},
                    'createdAt': DatabaseService._now_iso(),
                }
                return {'success': True, 'creditsBalance': new_balance}

            try:
                with conn.cursor(cursor_factory=RealDictCursor) as cur:
                    cur.execute(
                        f'SELECT data FROM {DatabaseService.USERS_TABLE} WHERE id = %s FOR UPDATE',
                        (user_id,),
                    )
                    row = cur.fetchone()
                    if not row:
                        raise ValueError('User not found')
                    balance = int(row['data'].get('creditsBalance', 0) or 0)
                    if balance < credits:
                        return {'success': False, 'creditsBalance': balance}
                    new_balance = balance - credits
                    updated = {**row['data'], 'creditsBalance': new_balance, 'updatedAt': DatabaseService._now_iso()}
                    cur.execute(
                        f'UPDATE {DatabaseService.USERS_TABLE} SET data = %s::jsonb WHERE id = %s',
                        (json.dumps(updated), user_id),
                    )
                    tx_doc = {
                        'userId': user_id,
                        'credits': -credits,
                        'balanceAfter': new_balance,
                        'source': source,
                        'transactionId': None,
                        'metadata': {},
                        'createdAt': DatabaseService._now_iso(),
                    }
                    cur.execute(
                        f'''
                        INSERT INTO {DatabaseService.CREDIT_TRANSACTIONS_TABLE}
                            (id, "userId", data, "createdAt")
                        VALUES (%s, %s, %s::jsonb, NOW())
                        ''',
                        (_new_id('tx'), user_id, json.dumps(tx_doc)),
                    )
                    return {'success': True, 'creditsBalance': new_balance}
            except Exception as exc:
                print(f'Error consuming credits: {exc}')
                DatabaseService._log_schema_hint(exc)
                raise

    @staticmethod
    def update_user_name(user_id: str, name: str) -> bool:
        return DatabaseService._patch_user(user_id, {'name': name}) is not None

    @staticmethod
    def get_user_by_email(email: str) -> Optional[Dict[str, Any]]:
        if not email:
            return None
        with DatabaseService._connection() as conn:
            if conn is None:
                for user in mock_data['users'].values():
                    if (user.get('email') or '').lower() == email.lower():
                        return user
                return None
            try:
                with conn.cursor(cursor_factory=RealDictCursor) as cur:
                    cur.execute(
                        f'''
                        SELECT id, data FROM {DatabaseService.USERS_TABLE}
                        WHERE LOWER(email) = LOWER(%s) LIMIT 1
                        ''',
                        (email,),
                    )
                    row = cur.fetchone()
                    return DatabaseService._doc(row) if row else None
            except Exception as exc:
                print(f'Error getting user by email: {exc}')
                return None

    # ------------------------------------------------------------------
    # Consent
    # ------------------------------------------------------------------
    @staticmethod
    def record_legal_consent(
        user_id: str,
        version: str,
        documents: Optional[List[str]] = None,
        policy_snapshot: Optional[Dict[str, Any]] = None,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
        path: Optional[str] = None,
    ) -> Dict[str, Any]:
        if not user_id:
            raise ValueError('user_id is required')
        if not version:
            raise ValueError('version is required')

        consent_doc = {
            'userId': user_id,
            'version': version,
            'documents': documents or [],
            'policySnapshot': policy_snapshot or {},
            'acceptedAt': DatabaseService._now_iso(),
            'ipAddress': ip_address or '',
            'userAgent': user_agent or '',
            'path': path or '',
            'createdAt': DatabaseService._now_iso(),
        }

        with DatabaseService._connection() as conn:
            if conn is None:
                key = f'{user_id}:{version}'
                if key in mock_data['legal_consents']:
                    return {'success': True, 'consent': mock_data['legal_consents'][key], 'deduplicated': True}
                mock_data['legal_consents'][key] = consent_doc
                return {'success': True, 'consent': consent_doc}

            try:
                with conn.cursor(cursor_factory=RealDictCursor) as cur:
                    cur.execute(
                        f'''
                        SELECT id, data FROM {DatabaseService.LEGAL_CONSENTS_TABLE}
                        WHERE "userId" = %s AND version = %s LIMIT 1
                        ''',
                        (user_id, version),
                    )
                    existing = cur.fetchone()
                    if existing:
                        return {
                            'success': True,
                            'consent': DatabaseService._doc(existing),
                            'deduplicated': True,
                        }
                    cur.execute(
                        f'''
                        INSERT INTO {DatabaseService.LEGAL_CONSENTS_TABLE}
                            (id, "userId", version, data, "acceptedAt")
                        VALUES (%s, %s, %s, %s::jsonb, NOW())
                        RETURNING id, data
                        ''',
                        (_new_id('consent'), user_id, version, json.dumps(consent_doc)),
                    )
                    inserted = cur.fetchone()
                    return {
                        'success': True,
                        'consent': DatabaseService._doc(inserted) if inserted else consent_doc,
                    }
            except Exception as exc:
                print(f'Error recording consent: {exc}')
                DatabaseService._log_schema_hint(exc)
                raise

    @staticmethod
    def get_latest_legal_consent(user_id: str) -> Optional[Dict[str, Any]]:
        if not user_id:
            return None
        with DatabaseService._connection() as conn:
            if conn is None:
                candidates = [
                    c for c in mock_data['legal_consents'].values() if c.get('userId') == user_id
                ]
                candidates.sort(key=lambda item: item.get('acceptedAt', ''), reverse=True)
                return candidates[0] if candidates else None
            try:
                with conn.cursor(cursor_factory=RealDictCursor) as cur:
                    cur.execute(
                        f'''
                        SELECT id, data FROM {DatabaseService.LEGAL_CONSENTS_TABLE}
                        WHERE "userId" = %s ORDER BY "acceptedAt" DESC LIMIT 1
                        ''',
                        (user_id,),
                    )
                    row = cur.fetchone()
                    return DatabaseService._doc(row) if row else None
            except Exception as exc:
                print(f'Error getting consent: {exc}')
                return None

    # ------------------------------------------------------------------
    # Images / generations / templates
    # ------------------------------------------------------------------
    @staticmethod
    def save_image(user_id: str, image_data: Dict[str, Any]) -> Dict[str, Any]:
        image_doc = {
            'userId': user_id,
            'template': image_data.get('template', ''),
            'aspectRatio': image_data.get('aspectRatio', ''),
            'quality': image_data.get('quality', ''),
            'model': image_data.get('model', ''),
            'isFavorite': image_data.get('isFavorite', False),
            'originalImageName': image_data.get('originalImageName', ''),
            'createdAt': DatabaseService._now_iso(),
            'updatedAt': DatabaseService._now_iso(),
            'deleted': False,
        }
        image_id = _new_id('img')

        with DatabaseService._connection() as conn:
            if conn is None:
                mock_data['images'][image_id] = {'id': image_id, **image_doc}
                return mock_data['images'][image_id]
            try:
                with conn.cursor(cursor_factory=RealDictCursor) as cur:
                    cur.execute(
                        f'''
                        INSERT INTO {DatabaseService.IMAGES_TABLE}
                            (id, "userId", data, "createdAt")
                        VALUES (%s, %s, %s::jsonb, NOW())
                        RETURNING id, data
                        ''',
                        (image_id, user_id, json.dumps(image_doc)),
                    )
                    row = cur.fetchone()
                    return DatabaseService._doc(row) if row else {'id': image_id, **image_doc}
            except Exception as exc:
                print(f'Error saving image: {exc}')
                DatabaseService._log_schema_hint(exc)
                raise

    @staticmethod
    def get_user_images(user_id: str) -> List[Dict[str, Any]]:
        with DatabaseService._connection() as conn:
            if conn is None:
                images = [
                    img for img in mock_data['images'].values()
                    if img.get('userId') == user_id and not img.get('deleted')
                ]
                images.sort(key=lambda x: x.get('createdAt', ''), reverse=True)
                return images
            try:
                with conn.cursor(cursor_factory=RealDictCursor) as cur:
                    cur.execute(
                        f'''
                        SELECT id, data FROM {DatabaseService.IMAGES_TABLE}
                        WHERE "userId" = %s ORDER BY "createdAt" DESC
                        ''',
                        (user_id,),
                    )
                    rows = [DatabaseService._doc(row) for row in cur.fetchall()]
                    return [row for row in rows if not row.get('deleted')]
            except Exception as exc:
                print(f'Error getting images: {exc}')
                return []

    @staticmethod
    def _patch_document(table: str, doc_id: str, patch: Dict[str, Any], user_id: Optional[str] = None) -> bool:
        patch = {**patch, 'updatedAt': DatabaseService._now_iso()}
        with DatabaseService._connection() as conn:
            if conn is None:
                store = mock_data['images'] if table == DatabaseService.IMAGES_TABLE else mock_data['user_templates']
                existing = store.get(doc_id)
                if existing and (not user_id or existing.get('userId') == user_id):
                    existing.update(patch)
                    return True
                return False
            try:
                with conn.cursor() as cur:
                    where = 'id = %s'
                    params: List[Any] = [json.dumps(patch), doc_id]
                    if user_id:
                        where += ' AND "userId" = %s'
                        params.append(user_id)
                    cur.execute(
                        f'UPDATE {table} SET data = data || %s::jsonb WHERE {where}',
                        tuple(params),
                    )
                    return cur.rowcount > 0
            except Exception as exc:
                print(f'Error updating document: {exc}')
                return False

    @staticmethod
    def update_image_favorite(image_id: str, is_favorite: bool, user_id: Optional[str] = None) -> bool:
        return DatabaseService._patch_document(
            DatabaseService.IMAGES_TABLE, image_id, {'isFavorite': is_favorite}, user_id
        )

    @staticmethod
    def delete_image(image_id: str, user_id: Optional[str] = None) -> bool:
        return DatabaseService._patch_document(
            DatabaseService.IMAGES_TABLE,
            image_id,
            {'deleted': True, 'deletedAt': DatabaseService._now_iso()},
            user_id,
        )

    @staticmethod
    def save_generation(user_id: str, generation_data: Dict[str, Any]) -> Dict[str, Any]:
        doc = {
            'userId': user_id,
            'template': generation_data.get('template', ''),
            'imageCount': generation_data.get('imageCount', 0),
            'originalImage': generation_data.get('originalImage', ''),
            'imageIds': generation_data.get('imageIds', []),
            'createdAt': DatabaseService._now_iso(),
        }
        generation_id = _new_id('gen')
        with DatabaseService._connection() as conn:
            if conn is None:
                mock_data['generations'][generation_id] = {'id': generation_id, **doc}
                return mock_data['generations'][generation_id]
            try:
                with conn.cursor(cursor_factory=RealDictCursor) as cur:
                    cur.execute(
                        f'''
                        INSERT INTO {DatabaseService.GENERATIONS_TABLE}
                            (id, "userId", data, "createdAt")
                        VALUES (%s, %s, %s::jsonb, NOW())
                        RETURNING id, data
                        ''',
                        (generation_id, user_id, json.dumps(doc)),
                    )
                    row = cur.fetchone()
                    return DatabaseService._doc(row) if row else {'id': generation_id, **doc}
            except Exception as exc:
                print(f'Error saving generation: {exc}')
                raise

    @staticmethod
    def get_user_generations(user_id: str) -> List[Dict[str, Any]]:
        with DatabaseService._connection() as conn:
            if conn is None:
                rows = [g for g in mock_data['generations'].values() if g.get('userId') == user_id]
                rows.sort(key=lambda x: x.get('createdAt', ''), reverse=True)
                return rows
            try:
                with conn.cursor(cursor_factory=RealDictCursor) as cur:
                    cur.execute(
                        f'''
                        SELECT id, data FROM {DatabaseService.GENERATIONS_TABLE}
                        WHERE "userId" = %s ORDER BY "createdAt" DESC
                        ''',
                        (user_id,),
                    )
                    return [DatabaseService._doc(row) for row in cur.fetchall()]
            except Exception as exc:
                print(f'Error getting generations: {exc}')
                return []

    @staticmethod
    def get_user_templates(user_id: str) -> List[Dict[str, Any]]:
        with DatabaseService._connection() as conn:
            if conn is None:
                return [
                    t for t in mock_data['user_templates'].values()
                    if t.get('userId') == user_id and not t.get('deleted')
                ]
            try:
                with conn.cursor(cursor_factory=RealDictCursor) as cur:
                    cur.execute(
                        f'''
                        SELECT id, data FROM {DatabaseService.USER_TEMPLATES_TABLE}
                        WHERE "userId" = %s ORDER BY "createdAt" DESC
                        ''',
                        (user_id,),
                    )
                    rows = [DatabaseService._doc(row) for row in cur.fetchall()]
                    return [row for row in rows if not row.get('deleted')]
            except Exception as exc:
                print(f'Error getting templates: {exc}')
                return []

    @staticmethod
    def save_user_template(user_id: str, data: Dict[str, Any]) -> Dict[str, Any]:
        payload = {
            'userId': user_id,
            'name': data.get('name', 'My Template'),
            'description': data.get('description', ''),
            'prompt': data.get('prompt', ''),
            'icon': data.get('icon', '🎨'),
            'color': data.get('color', 'slate'),
            'updatedAt': DatabaseService._now_iso(),
        }
        template_id = data.get('id') or _new_id('ut')

        with DatabaseService._connection() as conn:
            if conn is None:
                existing = mock_data['user_templates'].get(template_id, {})
                if not existing:
                    payload['createdAt'] = DatabaseService._now_iso()
                mock_data['user_templates'][template_id] = {**existing, 'id': template_id, **payload}
                return mock_data['user_templates'][template_id]
            try:
                with conn.cursor(cursor_factory=RealDictCursor) as cur:
                    existing = None
                    if data.get('id'):
                        cur.execute(
                            f'''
                            SELECT id, data FROM {DatabaseService.USER_TEMPLATES_TABLE}
                            WHERE id = %s AND "userId" = %s LIMIT 1
                            ''',
                            (template_id, user_id),
                        )
                        existing = cur.fetchone()
                    if existing:
                        merged = {**existing['data'], **payload}
                        cur.execute(
                            f'UPDATE {DatabaseService.USER_TEMPLATES_TABLE} SET data = %s::jsonb WHERE id = %s',
                            (json.dumps(merged), template_id),
                        )
                        return {**merged, 'id': template_id}
                    payload['createdAt'] = DatabaseService._now_iso()
                    cur.execute(
                        f'''
                        INSERT INTO {DatabaseService.USER_TEMPLATES_TABLE}
                            (id, "userId", data, "createdAt")
                        VALUES (%s, %s, %s::jsonb, NOW())
                        RETURNING id, data
                        ''',
                        (template_id, user_id, json.dumps(payload)),
                    )
                    row = cur.fetchone()
                    return DatabaseService._doc(row) if row else {'id': template_id, **payload}
            except Exception as exc:
                print(f'Error saving template: {exc}')
                raise

    @staticmethod
    def delete_user_template(template_id: str, user_id: Optional[str] = None) -> bool:
        return DatabaseService._patch_document(
            DatabaseService.USER_TEMPLATES_TABLE, template_id, {'deleted': True}, user_id
        )


# Descriptive alias for new code.
PostgresService = DatabaseService
