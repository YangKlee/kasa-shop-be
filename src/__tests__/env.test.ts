import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  isDevelopmentEnvMode,
  loadEnvFiles,
  resolveEnvFiles,
} from '../config/env';

describe('env config loader', () => {
  describe('isDevelopmentEnvMode', () => {
    it('returns true when --env=development is present in argv', () => {
      expect(
        isDevelopmentEnvMode(['node', 'src/server.ts', '--env=development'], {}),
      ).toBe(true);
    });

    it('returns true when APP_ENV is development', () => {
      expect(
        isDevelopmentEnvMode(['node', 'dist/server.js'], {
          APP_ENV: 'development',
        }),
      ).toBe(true);
    });

    it('returns false in default/production mode', () => {
      expect(
        isDevelopmentEnvMode(['node', 'dist/server.js'], {
          NODE_ENV: 'production',
        }),
      ).toBe(false);
    });
  });

  describe('resolveEnvFiles', () => {
    const cwd = path.resolve('/tmp/kasa-shop-be-test');
    const devFile = path.resolve(cwd, '.env.development');
    const defaultFile = path.resolve(cwd, '.env');
    const customFile = path.resolve(cwd, '.env.custom');

    it('prioritizes .env.development then .env in dev mode when both exist', () => {
      const existing = new Set([devFile, defaultFile]);
      expect(
        resolveEnvFiles({
          cwd,
          argv: ['node', 'src/server.ts', '--env=development'],
          envVars: {},
          existsSync: (p) => existing.has(p),
        }),
      ).toEqual([devFile, defaultFile]);
    });

    it('falls back to .env in dev mode when .env.development does not exist', () => {
      const existing = new Set([defaultFile]);
      expect(
        resolveEnvFiles({
          cwd,
          argv: ['node', 'src/server.ts', '--env=development'],
          envVars: {},
          existsSync: (p) => existing.has(p),
        }),
      ).toEqual([defaultFile]);
    });

    it('loads only .env in production mode even if .env.development exists', () => {
      const existing = new Set([devFile, defaultFile]);
      expect(
        resolveEnvFiles({
          cwd,
          argv: ['node', 'dist/server.js'],
          envVars: { NODE_ENV: 'production' },
          existsSync: (p) => existing.has(p),
        }),
      ).toEqual([defaultFile]);
    });

    it('prioritizes explicit ENV_FILE before .env and deduplicates .env', () => {
      const existing = new Set([customFile, defaultFile]);
      expect(
        resolveEnvFiles({
          cwd,
          argv: ['node', 'dist/server.js'],
          envVars: { ENV_FILE: '.env.custom' },
          existsSync: (p) => existing.has(p),
        }),
      ).toEqual([customFile, defaultFile]);

      expect(
        resolveEnvFiles({
          cwd,
          argv: ['node', 'dist/server.js'],
          envVars: { ENV_FILE: '.env' },
          existsSync: (p) => existing.has(p),
        }),
      ).toEqual([defaultFile]);
    });
  });

  describe('loadEnvFiles', () => {
    it('loads variables from .env.development before .env without overwriting earlier values', () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kasa-env-test-'));
      try {
        const devPath = path.join(tmpDir, '.env.development');
        const prodPath = path.join(tmpDir, '.env');
        fs.writeFileSync(
          devPath,
          'KASA_TEST_SHARED=from_dev\nKASA_TEST_DEV_ONLY=1\n',
        );
        fs.writeFileSync(
          prodPath,
          'KASA_TEST_SHARED=from_prod\nKASA_TEST_PROD_FALLBACK=2\n',
        );

        delete process.env.KASA_TEST_SHARED;
        delete process.env.KASA_TEST_DEV_ONLY;
        delete process.env.KASA_TEST_PROD_FALLBACK;

        const loaded = loadEnvFiles({
          cwd: tmpDir,
          argv: ['node', 'src/server.ts', '--env=development'],
          envVars: {},
        });

        expect(loaded).toEqual([devPath, prodPath]);
        expect(process.env.KASA_TEST_SHARED).toBe('from_dev');
        expect(process.env.KASA_TEST_DEV_ONLY).toBe('1');
        expect(process.env.KASA_TEST_PROD_FALLBACK).toBe('2');
      } finally {
        delete process.env.KASA_TEST_SHARED;
        delete process.env.KASA_TEST_DEV_ONLY;
        delete process.env.KASA_TEST_PROD_FALLBACK;
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });
  });
});
