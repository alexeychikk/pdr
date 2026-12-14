import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { paths } from '../../app/paths';
import { setThemePreference, useThemePreference } from '../../app/theme';
import { Button } from '../../components/Button/Button';
import { ExternalLink } from '../../components/ContentLink/ContentLink';
import { Modal } from '../../components/Modal/Modal';
import { showToast } from '../../components/Toast/toastStore';
import {
  downloadProgressExport,
  parseProgressExport,
  type ParsedImport,
} from '../../progress/exportImport';
import { useProgress, useProgressStore } from '../../progress/store';
import { setReaderTextSize, TEXT_SIZES, useReaderTextSize } from '../reader/readerPreferences';
import { DAILY_GOAL_OPTIONS, goalLabel } from '../stats/goals';
import styles from './settings.module.css';

const RESET_CONFIRMATION = 'СКИНУТИ';

function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className={styles.segmented}>
      <legend className={styles.rowLabel}>{label}</legend>
      <div className={styles.segments}>
        {options.map((option) => (
          <label key={option.value} className={styles.segment}>
            <input
              type="radio"
              name={label}
              checked={option.value === value}
              onChange={() => {
                onChange(option.value);
              }}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.group} aria-labelledby={`settings-${title}`}>
      <h2 id={`settings-${title}`} className={styles.groupTitle}>
        {title}
      </h2>
      <div className={styles.card}>{children}</div>
    </section>
  );
}

function useOfflineReady(): boolean {
  const [ready, setReady] = useState(
    () => 'serviceWorker' in navigator && Boolean(navigator.serviceWorker.controller),
  );
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    let active = true;
    void navigator.serviceWorker.ready.then(() => {
      if (active) setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);
  return ready;
}

export function SettingsPage() {
  const theme = useThemePreference();
  const textSize = useReaderTextSize();
  const settings = useProgress((progress) => progress.settings);
  const progress = useProgress((value) => value);
  const updateSettings = useProgressStore((state) => state.updateSettings);
  const replaceProgress = useProgressStore((state) => state.replaceProgress);
  const resetProgress = useProgressStore((state) => state.resetProgress);
  const offlineReady = useOfflineReady();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<ParsedImport>();
  const [importError, setImportError] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetText, setResetText] = useState('');

  const closeImport = useCallback(() => {
    setPendingImport(undefined);
  }, []);
  const closeImportError = useCallback(() => {
    setImportError(false);
  }, []);
  const closeReset = useCallback(() => {
    setResetOpen(false);
    setResetText('');
  }, []);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      setPendingImport(parseProgressExport(await file.text()));
    } catch {
      setImportError(true);
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <section className={styles.page}>
      <h1>Налаштування</h1>

      <Group title="Вигляд">
        <Segmented
          label="Тема"
          value={theme}
          options={[
            { value: 'system', label: 'Системна' },
            { value: 'light', label: 'Світла' },
            { value: 'dark', label: 'Темна' },
          ]}
          onChange={setThemePreference}
        />
        <Segmented
          label="Розмір тексту правил"
          value={textSize}
          options={TEXT_SIZES.map((size) => ({ value: size, label: `${String(size)} px` }))}
          onChange={setReaderTextSize}
        />
      </Group>

      <Group title="Навчання">
        <Segmented
          label="Щоденна мета"
          value={settings.dailyGoalXp}
          options={DAILY_GOAL_OPTIONS.map((option) => ({
            value: option.xp,
            label: goalLabel(option),
          }))}
          onChange={(value) => {
            updateSettings({ dailyGoalXp: value });
          }}
        />
        <Segmented
          label="Нових карток на день"
          value={settings.newCardsPerDay}
          options={[
            { value: 5, label: '5' },
            { value: 10, label: '10' },
            { value: 20, label: '20' },
          ]}
          onChange={(value) => {
            updateSettings({ newCardsPerDay: value });
          }}
        />
      </Group>

      <Group title="Дані">
        <p className={styles.note}>
          Прогрес зберігається лише в цьому браузері. Збережіть його у файл, щоб перенести на інший
          пристрій або не втратити.
        </p>
        <div className={styles.buttons}>
          <Button
            variant="secondary"
            onClick={() => {
              downloadProgressExport(progress);
              showToast('Файл збережено');
            }}
          >
            Експортувати прогрес
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              fileRef.current?.click();
            }}
          >
            Імпортувати прогрес
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className={styles.fileInput}
            aria-label="Файл прогресу для імпорту"
            tabIndex={-1}
            onChange={(event) => {
              void onFile(event.target.files?.[0]);
            }}
          />
          <Button
            variant="danger"
            onClick={() => {
              setResetOpen(true);
            }}
          >
            Скинути весь прогрес
          </Button>
        </div>
      </Group>

      <Group title="Про застосунок">
        <p className={styles.note}>
          {offlineReady ? 'Працює офлайн ✓' : 'Офлайн-режим готується…'}
        </p>
        <p className={styles.note}>
          Текст Правил дорожнього руху:{' '}
          <ExternalLink href="https://pdr.infotech.gov.ua/theory/rules/1">
            pdr.infotech.gov.ua
          </ExternalLink>
        </p>
        <p className={styles.note}>
          <Link to={paths.sources()}>Джерела та ліцензії</Link> — звідки тексти й зображення та хто
          їх автори.
        </p>
      </Group>

      {pendingImport && (
        <Modal
          title="Замінити прогрес?"
          onClose={closeImport}
          actions={
            <>
              <Button variant="ghost" onClick={closeImport}>
                Скасувати
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  replaceProgress(pendingImport.progress);
                  setPendingImport(undefined);
                  showToast('Прогрес імпортовано');
                }}
              >
                Замінити
              </Button>
            </>
          }
        >
          <p>
            Замінити поточний прогрес даними з файлу від{' '}
            {new Date(pendingImport.exportedAt).toLocaleDateString('uk-UA')}? Поточний прогрес буде
            втрачено.
          </p>
        </Modal>
      )}

      {importError && (
        <Modal
          title="Не вдалося імпортувати"
          onClose={closeImportError}
          actions={
            <Button variant="primary" onClick={closeImportError}>
              Зрозуміло
            </Button>
          }
        >
          <p>Файл не схожий на експорт ПДР або пошкоджений.</p>
        </Modal>
      )}

      {resetOpen && (
        <Modal
          title="Скинути весь прогрес?"
          onClose={closeReset}
          actions={
            <>
              <Button variant="ghost" onClick={closeReset}>
                Скасувати
              </Button>
              <Button
                variant="danger"
                disabled={resetText.trim().toLocaleUpperCase('uk') !== RESET_CONFIRMATION}
                onClick={() => {
                  resetProgress();
                  closeReset();
                  showToast('Прогрес скинуто');
                }}
              >
                Скинути
              </Button>
            </>
          }
        >
          <p>Уроки, закладки, повторення й результати іспитів буде видалено назавжди.</p>
          <label htmlFor="reset-confirm" className={styles.rowLabel}>
            Введіть {RESET_CONFIRMATION} для підтвердження
          </label>
          <input
            id="reset-confirm"
            className={styles.textInput}
            value={resetText}
            autoComplete="off"
            onChange={(event) => {
              setResetText(event.target.value);
            }}
          />
        </Modal>
      )}
    </section>
  );
}

export { SettingsPage as Component };
