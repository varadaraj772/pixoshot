'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookmarkPlus, Copy, FolderHeart, Plus, Trash2, X } from 'lucide-react';
import {
  buildReferenceImage,
  createProductProfile,
  deleteProductProfile,
  duplicateProductProfile,
  getProductProfileWithImages,
  listProductProfiles,
} from '../../services/productProfileService';
import type { ProductIdentityProfile, ReferenceImage } from '../../../types/productProfiles';

interface ReferenceManagerProps {
  references: ReferenceImage[];
  onChange: (next: ReferenceImage[]) => void;
  maxReferences: number | null;
  selectedProfileId: string | null;
  onSelectProfile: (profileId: string | null) => void;
}

const ReferenceManager = ({
  references,
  onChange,
  maxReferences,
  selectedProfileId,
  onSelectProfile,
}: ReferenceManagerProps) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [profiles, setProfiles] = useState<ProductIdentityProfile[]>([]);
  const [profileName, setProfileName] = useState('');
  const [profileDesc, setProfileDesc] = useState('');
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveLimit = maxReferences ?? 14;

  const reloadProfiles = async () => {
    const list = await listProductProfiles();
    setProfiles(list);
  };

  useEffect(() => {
    let active = true;
    listProductProfiles()
      .then((list) => {
        if (active) setProfiles(list);
      })
      .catch((error) => {
        if (active) setError(error instanceof Error ? error.message : 'Could not load saved profiles.');
      });
    return () => {
      active = false;
    };
  }, []);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    const incoming = Array.from(fileList);
    if (references.length + incoming.length > effectiveLimit) {
      setError(`This model allows at most ${effectiveLimit} reference image(s).`);
      return;
    }

    try {
      const built: ReferenceImage[] = [];
      for (let i = 0; i < incoming.length; i += 1) {
        const file = incoming[i];
        if (!file) continue;
        built.push(await buildReferenceImage(file, references.length + i));
      }
      onChange([...references, ...built]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add reference image.');
    }
  };

  const moveReference = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= references.length) return;
    const copy = [...references];
    const currentItem = copy[index];
    const targetItem = copy[target];
    if (!currentItem || !targetItem) return;
    copy[index] = { ...targetItem, order: index };
    copy[target] = { ...currentItem, order: target };
    onChange(copy);
  };

  const removeReference = (index: number) => {
    const next = references
      .filter((_, idx) => idx !== index)
      .map((item, idx) => ({ ...item, order: idx }));
    onChange(next);
  };

  const handleSaveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!profileName.trim() || references.length === 0) return;
    setError(null);
    const created = await createProductProfile({
      name: profileName,
      description: profileDesc,
      references,
    });
    setProfileName('');
    setProfileDesc('');
    setShowSaveForm(false);
    await reloadProfiles();
    onSelectProfile(created.id);
  };

  const handleLoadProfile = async (profileId: string) => {
    if (!profileId) {
      onSelectProfile(null);
      return;
    }
    setError(null);
    const { images } = await getProductProfileWithImages(profileId);
    if (images.length > effectiveLimit) {
      setError(
        `Profile has ${images.length} images, which exceeds this model's limit of ${effectiveLimit}.`
      );
      return;
    }
    onSelectProfile(profileId);
    onChange(images);
  };

  const handleDuplicateProfile = async () => {
    if (!selectedProfileId) return;
    const copy = await duplicateProductProfile(selectedProfileId);
    await reloadProfiles();
    if (copy) onSelectProfile(copy.id);
  };

  const handleDeleteProfile = async () => {
    if (!selectedProfileId) return;
    await deleteProductProfile(selectedProfileId);
    onSelectProfile(null);
    await reloadProfiles();
  };

  return (
    <div className="space-y-3 rounded-xl border border-zinc-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FolderHeart className="h-4 w-4 text-zinc-700" />
          <h3 className="text-sm font-semibold text-zinc-950">
            Reference images & Product Profiles
          </h3>
          <span className="font-mono text-xs text-zinc-500">
            ({references.length}/{effectiveLimit})
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={references.length >= effectiveLimit}
            className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" /> Add ref
          </button>
          {references.length > 0 && (
            <button
              type="button"
              onClick={() => setShowSaveForm((prev) => !prev)}
              className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
            >
              <BookmarkPlus className="h-3.5 w-3.5" /> Save profile
            </button>
          )}
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/heic,image/heif"
        multiple
        className="hidden"
        onChange={(e) => {
          void handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {profiles.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedProfileId || ''}
            onChange={(e) => void handleLoadProfile(e.target.value)}
            className="h-9 flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-800"
            aria-label="Load Product Identity Profile"
          >
            <option value="">Select saved Product Profile...</option>
            {profiles.map((prof) => (
              <option key={prof.id} value={prof.id}>
                {prof.name} ({prof.referenceImageIds.length} refs)
              </option>
            ))}
          </select>
          {selectedProfileId && (
            <>
              <button
                type="button"
                onClick={() => void handleDuplicateProfile()}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-zinc-200 px-2.5 text-xs text-zinc-700 hover:bg-zinc-50"
                title="Duplicate profile"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteProfile()}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-red-200 px-2.5 text-xs text-red-600 hover:bg-red-50"
                title="Delete profile"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      )}

      {showSaveForm && (
        <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3">
          <input
            value={profileName}
            onChange={(e) => setProfileName(e.target.value)}
            placeholder="Product name (e.g. Matte Coffee Tumbler)"
            required
            className="h-9 w-full rounded-lg border border-zinc-300 bg-white px-3 text-xs text-zinc-900"
          />
          <input
            value={profileDesc}
            onChange={(e) => setProfileDesc(e.target.value)}
            placeholder="Optional notes (brand color, packaging, angles)"
            className="h-9 w-full rounded-lg border border-zinc-300 bg-white px-3 text-xs text-zinc-900"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowSaveForm(false)}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Save locally
            </button>
          </div>
        </form>
      )}

      {references.length > 0 ? (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {references.map((ref, idx) => (
            <div key={ref.id} className="group relative rounded-lg border border-zinc-200 bg-zinc-50 p-1">
              <div className="aspect-square overflow-hidden rounded bg-white">
                {ref.thumbnailDataUrl ? (
                  <img
                    src={ref.thumbnailDataUrl}
                    alt={ref.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-[10px] text-zinc-400">
                    {ref.name}
                  </div>
                )}
              </div>
              <div className="mt-1 flex items-center justify-between px-0.5">
                <button
                  type="button"
                  onClick={() => moveReference(idx, -1)}
                  disabled={idx === 0}
                  className="rounded p-0.5 text-zinc-500 hover:bg-zinc-200 disabled:opacity-30"
                  aria-label="Move reference left"
                >
                  <ArrowLeft className="h-3 w-3" />
                </button>
                <span className="font-mono text-[10px] text-zinc-500">#{idx + 1}</span>
                <button
                  type="button"
                  onClick={() => moveReference(idx, 1)}
                  disabled={idx === references.length - 1}
                  className="rounded p-0.5 text-zinc-500 hover:bg-zinc-200 disabled:opacity-30"
                  aria-label="Move reference right"
                >
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => removeReference(idx)}
                className="absolute -right-1.5 -top-1.5 rounded-full bg-red-600 p-0.5 text-white shadow hover:bg-red-700"
                aria-label={`Remove ${ref.name}`}
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-zinc-500">
          Add multiple angles or packaging references locally to preserve product identity across edits.
        </p>
      )}

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
};

export default ReferenceManager;
