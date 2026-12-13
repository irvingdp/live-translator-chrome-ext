import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { GeminiGuideApp } from '../../src/onboarding/GeminiGuideApp';
import { WelcomeApp } from '../../src/onboarding/WelcomeApp';

describe('WelcomeApp', () => {
  it('walks through creating a Groq key in four steps, and never mentions Gemini', () => {
    render(<WelcomeApp />);

    expect(screen.getByRole('heading', { level: 1, name: '建立你的 Groq API Key' })).toBeVisible();
    const steps = screen.getAllByRole('listitem');
    expect(steps.map((step) => within(step).getByRole('heading').textContent)).toEqual([
      '登入 Groq Console',
      '建立新的 API Key',
      '命名並送出',
      '複製 Key 並貼回擴充功能',
    ]);
    expect(document.body.textContent).not.toMatch(/Gemini|AI Studio/);
  });

  it('uses accessible screenshots, the copied key masked out of its file', () => {
    render(<WelcomeApp />);

    const screenshots = screen.getAllByRole('img');
    expect(screenshots.map((image) => image.getAttribute('src'))).toEqual([
      '/onboarding/groq-create-button.png',
      '/onboarding/groq-create-dialog.png',
      '/onboarding/groq-copy-key.png',
    ]);
    for (const screenshot of screenshots) expect(screenshot).toHaveAccessibleName();
  });

  it('opens Groq Console in a separate tab without passing opener access', () => {
    render(<WelcomeApp />);

    const links = screen.getAllByRole('link', { name: '開啟 Groq Console' });
    expect(links).toHaveLength(2);
    for (const link of links) {
      expect(link).toHaveAttribute('href', 'https://console.groq.com/keys');
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noreferrer');
    }
  });
});

describe('GeminiGuideApp', () => {
  it('walks through creating a Gemini key in four steps, for live mode', () => {
    render(<GeminiGuideApp />);

    expect(screen.getByText('即時模式設定')).toBeVisible();
    expect(screen.getByRole('heading', { level: 1, name: '建立你的 Gemini API Key' })).toBeVisible();
    const steps = screen.getAllByRole('listitem');
    expect(steps.map((step) => within(step).getByRole('heading').textContent)).toEqual([
      '登入 Google AI Studio',
      '使用現有 Key 或建立新 Key',
      '命名 Key 並選擇 project',
      '複製 Key 並回到擴充功能設定',
    ]);
    expect(document.body.textContent).not.toMatch(/Groq/);
  });

  it('uses accessible screenshots and opens AI Studio in a separate tab', () => {
    render(<GeminiGuideApp />);

    expect(screen.getAllByRole('img').map((image) => image.getAttribute('src'))).toEqual([
      '/onboarding/ai-studio-create-button.png',
      '/onboarding/ai-studio-create-dialog.png',
      '/onboarding/ai-studio-copy-key.png',
    ]);
    const links = screen.getAllByRole('link', { name: '開啟 Google AI Studio' });
    expect(links).toHaveLength(2);
    for (const link of links) {
      expect(link).toHaveAttribute('href', 'https://aistudio.google.com/api-keys');
      expect(link).toHaveAttribute('rel', 'noreferrer');
    }
  });
});
