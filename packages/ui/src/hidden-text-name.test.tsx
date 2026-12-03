// @vitest-environment jsdom
import './test-setup.js';

import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { Button } from './button.js';
import { CopyButton } from './copy-button.js';
import { HiddenSuffix } from './hidden-suffix.js';
import { SecretField } from './secret-field.js';

// A consumer saw the name "Replaystep 3" in jsdom for a button whose hidden text started with a
// space inside the hidden span. That is a jsdom quirk, not a browser bug: jsdom's accessible name
// code trims the text of each inline element, so the leading space goes. Chrome for Testing
// (Chromium 1234), with styles.css loaded, names the same markup "Replay step 3": the hidden span
// is absolutely positioned, so the browser treats it as a block and adds the separating space.
// This package puts the space outside the hidden span, which every name algorithm keeps.

it('keeps the space before hidden text the package composes', () => {
  render(
    <>
      <Button>
        Replay
        <HiddenSuffix text="step 3" />
      </Button>
      <CopyButton value="a" label="Copy address" context="of output 1" />
      <SecretField label="Recovery word" />
    </>
  );

  expect(screen.getByRole('button', { name: 'Replay step 3' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Copy address of output 1' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Show Recovery word' })).toBeVisible();
});

it('shows the jsdom quirk: a space inside the hidden span is dropped from the name', () => {
  render(
    <button type="button">
      Replay<span className="cteic-visually-hidden"> step 3</span>
    </button>
  );

  // A browser names this "Replay step 3". If jsdom fixes the quirk, this fails: delete the test.
  expect(screen.getByRole('button')).toHaveAccessibleName('Replaystep 3');
});
