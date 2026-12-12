import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import ModelCapabilities from '../app/components/models/ModelCapabilities';
import { MODEL_REGISTRY } from '../server/adapters/registry';

const model = MODEL_REGISTRY['nano-banana-3']!;

describe('ModelCapabilities', () => {
  it('renders every capability for a full-featured model', () => {
    render(<ModelCapabilities model={model} />);
    expect(screen.getByRole('heading', { name: 'What Nano Banana 3 can do' })).toBeInTheDocument();
    for (const label of [
      'Image generation',
      'Multi-turn editing',
      'Reference images',
      'Transparent background',
      'Binary mask editing',
      'Visual annotation editing',
      'Layer decomposition',
      'Editable SVG layers',
      'Native upscaling',
      'Google Search grounding',
      'Sizes and ratios',
    ]) {
      expect(screen.getByRole('heading', { name: label })).toBeInTheDocument();
    }
  });

  it('renders a compact collapsible list for the studio', () => {
    render(<ModelCapabilities model={model} variant="compact" />);
    expect(screen.getByText(/What Nano Banana 3 can do/)).toBeInTheDocument();
    expect(screen.getAllByText(/capabilit/i).length).toBeGreaterThan(0);
  });
});
