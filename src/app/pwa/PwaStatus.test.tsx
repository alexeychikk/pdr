import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Toaster } from '../../components/Toast/Toaster';
import { useToastStore } from '../../components/Toast/toastStore';
import { PwaStatus } from './PwaStatus';

const registration = vi.hoisted(() => ({ needRefresh: false, offlineReady: false }));

vi.mock('virtual:pwa-register/react', async () => {
  const { useState } = await import('react');
  return {
    useRegisterSW: () => ({
      offlineReady: useState(registration.offlineReady),
      needRefresh: useState(registration.needRefresh),
      updateServiceWorker: () => Promise.resolve(),
    }),
  };
});

function setController(controller: object | null) {
  Object.defineProperty(navigator, 'serviceWorker', { value: { controller }, configurable: true });
}

function renderStatus() {
  return render(
    <>
      <PwaStatus />
      <Toaster />
    </>,
  );
}

describe('PwaStatus', () => {
  beforeEach(() => {
    registration.needRefresh = true;
  });

  afterEach(() => {
    act(() => {
      useToastStore.getState().dismiss();
    });
    Reflect.deleteProperty(navigator, 'serviceWorker');
  });

  it('offers the update on a page an older service worker serves', () => {
    setController({});
    renderStatus();
    expect(screen.getByText('Доступна нова версія')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Оновити' })).toBeInTheDocument();
  });

  it('offers no update on a page loaded from the network', () => {
    setController(null);
    renderStatus();
    expect(screen.queryByText('Доступна нова версія')).not.toBeInTheDocument();
  });

  it('shows the offline banner while the connection is down', () => {
    registration.needRefresh = false;
    renderStatus();
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByText('Офлайн — усе збережене працює')).toBeInTheDocument();
  });
});
