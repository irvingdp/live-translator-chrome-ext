import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { PopupApp, type PopupApi } from '../../src/popup/PopupApp';
import { INITIAL_RATING_PROMPT } from '../../src/core/rating-prompt';
import { DEFAULT_SETTINGS as INSTALL_DEFAULTS } from '../../src/core/settings';

// Most of these tests were written around live mode; a new install starts in
// read-ahead (see 'a new install' below), so they pin live mode explicitly.
const DEFAULT_SETTINGS = { ...INSTALL_DEFAULTS, transcriber: 'gemini' } as const;

function createApi(overrides: Partial<PopupApi> = {}): PopupApi {
  return {
    authorizeCurrentTab: vi.fn().mockResolvedValue(undefined),
    extensionVersion: vi.fn().mockReturnValue('1.4.0'),
    loadRatingPrompt: vi.fn().mockResolvedValue(INITIAL_RATING_PROMPT),
    saveRatingPrompt: vi.fn().mockResolvedValue(undefined),
    sendFeedback: vi.fn().mockResolvedValue(undefined),
    loadSettings: vi.fn().mockResolvedValue(DEFAULT_SETTINGS),
    saveSettings: vi.fn().mockResolvedValue(undefined),
    start: vi.fn().mockResolvedValue({ state: 'running', tabId: 42 }),
    status: vi.fn().mockResolvedValue({ state: 'idle' }),
    stop: vi.fn().mockResolvedValue({ state: 'idle' }),
    takeDeepgramRemovedNotice: vi.fn().mockResolvedValue(false),
    chromeTranslatorStatus: vi.fn().mockResolvedValue('available'),
    prepareChromeTranslator: vi.fn().mockResolvedValue(undefined),
    requestPermission: vi.fn().mockResolvedValue(true),
    webGpuAvailable: vi.fn().mockResolvedValue(true),
    localWhisperCached: vi.fn().mockResolvedValue(false),
    downloadLocalWhisper: vi.fn().mockResolvedValue(undefined),
    deleteLocalWhisper: vi.fn().mockResolvedValue(undefined),
    watchLocalWhisperDownload: vi.fn().mockReturnValue(() => undefined),
    currentSite: vi.fn().mockResolvedValue({ origin: 'https://www.bilibili.com', tabId: 42 }),
    allowSite: vi.fn().mockResolvedValue(true),
    ...overrides,
  };
}

describe('PopupApp', () => {
  it('authorizes the current tab while loading the popup', async () => {
    const api = createApi();

    render(<PopupApp api={api} />);

    await screen.findByLabelText('Gemini API Key');
    expect(api.authorizeCurrentTab).toHaveBeenCalledOnce();
  });

  it('offers only the transcribers that actually work', async () => {
    render(<PopupApp api={createApi()} />);

    const transcriber = await screen.findByLabelText('翻譯模式');

    expect(
      [...transcriber.querySelectorAll('option')].map(
        (option) => option.textContent,
      ),
    ).toEqual(['即時音訊模式', '預讀模式']);
    expect(transcriber).toHaveValue('gemini');
    // Live audio has no separate recognition or translation to choose.
    expect(screen.queryByLabelText('語音辨識')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('翻譯服務')).not.toBeInTheDocument();
  });

  it('asks for the Gemini API Key in live mode, and the default recognizer\'s key in read-ahead', async () => {
    const api = createApi();
    render(<PopupApp api={api} />);

    expect(await screen.findByText('API Key 尚未設定')).toBeVisible();
    expect(screen.getByLabelText('Gemini API Key')).toHaveAttribute(
      'type',
      'password',
    );
    expect(screen.queryByLabelText('Deepgram API Key')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Microsoft Translator API Key')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('翻譯模式'), {
      target: { value: 'gemini-read-ahead' },
    });

    // Read-ahead starts on Groq for both (DEFAULT_SETTINGS): one Groq key.
    expect(screen.getByLabelText('語音辨識')).toHaveValue('groq');
    expect(screen.getByLabelText('翻譯服務')).toHaveValue('groq');
    expect(screen.getByLabelText('Groq API Key')).toBeVisible();
    expect(screen.queryByLabelText('Gemini API Key')).not.toBeInTheDocument();
  });

  it('shows an API Key as missing as soon as its textbox is cleared', async () => {
    render(<PopupApp api={createApi({
      loadSettings: vi.fn().mockResolvedValue({
        ...DEFAULT_SETTINGS,
        geminiApiKey: 'gm',
      }),
    })} />);

    const key = await screen.findByLabelText('Gemini API Key');
    expect(screen.getByText('API Key 已設定')).toBeVisible();

    fireEvent.change(key, { target: { value: '' } });

    expect(screen.getByText('API Key 尚未設定')).toBeVisible();
    expect(screen.queryByText('API Key 已設定')).not.toBeInTheDocument();
  });

  it('saves an API Key only after explicit confirmation and can reveal it', async () => {
    const api = createApi();
    render(<PopupApp api={api} />);
    const key = await screen.findByLabelText('Gemini API Key');

    fireEvent.change(key, { target: { value: 'gm-new' } });
    expect(api.saveSettings).not.toHaveBeenCalled();
    expect(screen.getByText('API Key 尚未設定')).toBeVisible();
    expect(screen.queryByText('API Key 已設定')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '顯示 Gemini API Key' }));
    expect(key).toHaveAttribute('type', 'text');

    fireEvent.click(screen.getByRole('button', { name: '設定 Gemini API Key' }));
    await waitFor(() => expect(api.saveSettings).toHaveBeenCalledWith(
      expect.objectContaining({ geminiApiKey: 'gm-new' }),
    ));
    expect(screen.getByText('API Key 已設定')).toBeVisible();
    expect(screen.getByLabelText('Gemini API Key')).toHaveValue('gm-new');
  });

  it('names the key the selected provider actually needs', async () => {
    const api = createApi();
    render(<PopupApp api={api} />);
    await screen.findByText('API Key 尚未設定');

    fireEvent.click(screen.getByRole('switch', { name: '開始即時字幕' }));

    const missingKeyMessage = await screen.findByText(
      /請先輸入 Gemini API Key，前往申請:/,
    );
    expect(missingKeyMessage).toBeVisible();
    const guidance = missingKeyMessage.closest<HTMLElement>('[role="status"]');
    expect(guidance).not.toBeNull();
    expect(within(guidance!).getByRole('link', {
      name: '如何建立 Gemini API Key？',
    })).toHaveAttribute(
      'href',
      'gemini-guide.html',
    );
    expect(api.start).not.toHaveBeenCalled();
  });

  it('starts with normalized settings and changes the CTA to stop', async () => {
    const api = createApi({
      loadSettings: vi.fn().mockResolvedValue({ ...DEFAULT_SETTINGS, geminiApiKey: 'gm' }),
    });
    render(<PopupApp api={api} />);

    fireEvent.click(
      await screen.findByRole('switch', { name: '開始即時字幕' }),
    );

    await waitFor(() => expect(api.start).toHaveBeenCalledOnce());
    expect(await screen.findByRole('switch', { name: '停止字幕' })).toBeChecked();
  });

  it('keeps original and translation font controls independent', async () => {
    const api = createApi();
    render(<PopupApp api={api} />);
    const original = await screen.findByLabelText('原文字級');
    const translation = screen.getByLabelText('譯文字級');

    fireEvent.change(original, { target: { value: '32' } });

    expect(original).toHaveValue('32');
    expect(translation).toHaveValue('16');
  });

  it('saves colors from both the palette and an exact Hex value', async () => {
    const api = createApi();
    render(<PopupApp api={api} />);

    fireEvent.change(await screen.findByLabelText('原文顏色'), {
      target: { value: '#123456' },
    });
    await waitFor(() => expect(api.saveSettings).toHaveBeenCalledWith(
      expect.objectContaining({ originalTextColor: '#123456' }),
    ));

    const translationCode = screen.getByLabelText('譯文顏色色碼');
    fireEvent.change(translationCode, { target: { value: '#ABCDEF' } });
    fireEvent.blur(translationCode);
    await waitFor(() => expect(api.saveSettings).toHaveBeenCalledWith(
      expect.objectContaining({ translationTextColor: '#abcdef' }),
    ));
  });

  it('rejects incomplete Hex colors and restores both default colors atomically', async () => {
    const api = createApi({
      loadSettings: vi.fn().mockResolvedValue({
        ...DEFAULT_SETTINGS,
        originalTextColor: '#112233',
        translationTextColor: '#445566',
      }),
    });
    render(<PopupApp api={api} />);
    const originalCode = await screen.findByLabelText('原文顏色色碼');

    fireEvent.change(originalCode, { target: { value: '#fff' } });
    expect(originalCode).toHaveAttribute('aria-invalid', 'true');
    fireEvent.blur(originalCode);
    expect(originalCode).toHaveValue('#112233');
    expect(api.saveSettings).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '恢復預設顏色' }));
    await waitFor(() => expect(api.saveSettings).toHaveBeenCalledOnce());
    expect(api.saveSettings).toHaveBeenCalledWith(expect.objectContaining({
      originalTextColor: '#ffffff',
      translationTextColor: '#fde68a',
    }));
  });

  it('serializes settings writes so an older save cannot finish last', async () => {
    let releaseFirst!: () => void;
    const saveSettings = vi
      .fn()
      .mockImplementationOnce(
        () => new Promise<void>((resolve) => { releaseFirst = resolve; }),
      )
      .mockResolvedValue(undefined);
    render(<PopupApp api={createApi({ saveSettings })} />);
    const original = await screen.findByLabelText('原文字級');

    fireEvent.change(original, { target: { value: '30' } });
    fireEvent.change(original, { target: { value: '32' } });
    await waitFor(() => expect(saveSettings).toHaveBeenCalledTimes(1));

    releaseFirst();
    await waitFor(() => expect(saveSettings).toHaveBeenCalledTimes(2));
    expect(saveSettings).toHaveBeenLastCalledWith(
      expect.objectContaining({ originalFontSize: 32 }),
    );
  });

  it('keeps original and translation font sliders bounded after gaining shared range props', async () => {
    const api = createApi();
    render(<PopupApp api={api} />);
    const original = await screen.findByLabelText('原文字級');
    const translation = screen.getByLabelText('譯文字級');

    expect(original).toHaveAttribute('min', '12');
    expect(original).toHaveAttribute('max', '46');
    expect(original).toHaveValue('16');
    expect(translation).toHaveAttribute('min', '12');
    expect(translation).toHaveAttribute('max', '46');
    expect(translation).toHaveValue('16');

    fireEvent.change(original, { target: { value: '34' } });
    fireEvent.change(translation, { target: { value: '18' } });

    expect(original).toHaveValue('34');
    expect(translation).toHaveValue('18');
  });

  it('saves the background opacity when its slider moves', async () => {
    const api = createApi();
    render(<PopupApp api={api} />);

    fireEvent.change(await screen.findByLabelText('背景透明度'), {
      target: { value: '30' },
    });
    await waitFor(() =>
      expect(api.saveSettings).toHaveBeenCalledWith(
        expect.objectContaining({ backgroundOpacity: 30 }),
      ),
    );
  });

  it('links to the Gemini key guide, with no translator or line-width controls', async () => {
    const api = createApi();
    render(<PopupApp api={api} />);

    fireEvent.change(await screen.findByLabelText('翻譯模式'), {
      target: { value: 'gemini' },
    });

    await waitFor(() =>
      expect(api.saveSettings).toHaveBeenCalledWith(
        expect.objectContaining({ transcriber: 'gemini' }),
      ),
    );
    expect(screen.queryByLabelText('翻譯服務')).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: '如何建立 Gemini API Key？' }),
    ).toHaveAttribute('href', 'gemini-guide.html');
    // Gemini pairs complete semantic sentences; visual wrapping must not
    // create different source and target row counts.
    expect(screen.queryByLabelText('每行長度上限')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('每行長度下限')).not.toBeInTheDocument();
  });

  it('offers Google languages and no source choice in Gemini mode', async () => {
    const api = createApi({
      loadSettings: vi.fn().mockResolvedValue({
        ...DEFAULT_SETTINGS,
        transcriber: 'gemini',
      }),
    });
    render(<PopupApp api={api} />);

    const source = await screen.findByLabelText('來源語言');
    const target = screen.getByLabelText('目標語言');

    // The model detects the source itself; offering the choice would be a lie.
    expect(source).toBeDisabled();
    expect(source).toHaveValue('auto');
    expect(target).toHaveValue('zh-Hant');
    expect([...target.querySelectorAll('option')].length).toBeGreaterThan(70);

    fireEvent.change(target, { target: { value: 'pt-BR' } });
    await waitFor(() =>
      expect(api.saveSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          geminiTargetLanguage: 'pt-BR',
        }),
      ),
    );
  });

  it('lets read-ahead mode pick a source language, auto-detect by default', async () => {
    const api = createApi({
      loadSettings: vi.fn().mockResolvedValue({
        ...DEFAULT_SETTINGS,
        readAheadRecognizer: 'groq',
        transcriber: 'gemini-read-ahead',
      }),
    });
    render(<PopupApp api={api} />);

    const source = await screen.findByLabelText('來源語言');
    expect(screen.getByLabelText('Groq API Key')).toBeInTheDocument();
    expect(screen.queryByLabelText('Gemini API Key')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Deepgram API Key')).not.toBeInTheDocument();
    expect(source).toBeEnabled();
    expect(source).toHaveValue('auto');
    expect([...screen.getByLabelText('目標語言').querySelectorAll('option')].length)
      .toBeGreaterThan(70);

    fireEvent.change(source, { target: { value: 'ja' } });
    await waitFor(() =>
      expect(api.saveSettings).toHaveBeenCalledWith(
        expect.objectContaining({ geminiSourceLanguage: 'ja', transcriber: 'gemini-read-ahead' }),
      ),
    );
  });

  it('offers Hong Kong Traditional Chinese, and says live mode translates it into plain Traditional Chinese', async () => {
    render(<PopupApp api={createApi({ loadSettings: vi.fn().mockResolvedValue({ ...DEFAULT_SETTINGS, geminiTargetLanguage: 'zh-HK' }) })} />);
    expect(await screen.findByLabelText('目標語言')).toHaveValue('zh-HK');
    expect(screen.getByText(/即時音訊模式不分地區/)).toBeVisible();
  });

  it('offers to allow the site when read-ahead needs it, asking inside the click', async () => {
    const api = createApi({
      status: vi.fn().mockResolvedValue({ error: 'read_ahead_needs_site_access', state: 'error', tabId: 42 }),
    });
    render(<PopupApp api={api} />);
    expect(await screen.findByText('允許這個網站使用預讀模式')).toBeVisible();
    expect(screen.getByText('www.bilibili.com')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '允許並重新整理' }));
    expect(api.allowSite).toHaveBeenCalledWith({ origin: 'https://www.bilibili.com', tabId: 42 });
  });

  it('says so when the viewer declines the site permission', async () => {
    const api = createApi({
      allowSite: vi.fn().mockResolvedValue(false),
      status: vi.fn().mockResolvedValue({ error: 'read_ahead_needs_site_access', state: 'error', tabId: 42 }),
    });
    render(<PopupApp api={api} />);
    fireEvent.click(await screen.findByRole('button', { name: '允許並重新整理' }));
    expect(await screen.findByText('沒有取得這個網站的權限，預讀模式無法在這裡使用。')).toBeVisible();
  });

  describe('read-ahead services', () => {
    const readAheadApi = (settings: Record<string, unknown> = {}, overrides: Partial<PopupApi> = {}) =>
      createApi({
        loadSettings: vi.fn().mockResolvedValue({
          ...DEFAULT_SETTINGS,
          readAheadRecognizer: 'local',
          readAheadTranslator: 'chrome',
          transcriber: 'gemini-read-ahead',
          ...settings,
        }),
        ...overrides,
      });

    it('shows recognition and translation only in read-ahead mode, offering no Gemini there', async () => {
      render(<PopupApp api={readAheadApi()} />);

      const recognizer = await screen.findByLabelText('語音辨識');
      expect([...recognizer.querySelectorAll('option')].map((option) => option.textContent))
        .toEqual(['本地 Whisper（在這台電腦執行）', 'Groq Whisper']);
      const translator = screen.getByLabelText('翻譯服務');
      expect(translator).toBeEnabled();
      expect(translator).toHaveValue('chrome');
      expect(screen.queryByLabelText('Gemini API Key')).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Groq API Key')).not.toBeInTheDocument();

      fireEvent.change(screen.getByLabelText('翻譯模式'), { target: { value: 'gemini' } });
      expect(screen.queryByLabelText('語音辨識')).not.toBeInTheDocument();
      expect(screen.queryByLabelText('翻譯服務')).not.toBeInTheDocument();
    });

    it('asks for the Groq permission when Groq is chosen, then shows its key instead of Gemini', async () => {
      const api = readAheadApi();
      render(<PopupApp api={api} />);

      fireEvent.change(await screen.findByLabelText('語音辨識'), { target: { value: 'groq' } });

      await waitFor(() => expect(api.saveSettings).toHaveBeenCalledWith(
        expect.objectContaining({ readAheadRecognizer: 'groq' }),
      ));
      expect(api.requestPermission).toHaveBeenCalledWith('groq');
      expect(screen.getByLabelText('Groq API Key')).toBeInTheDocument();
      expect(screen.queryByLabelText('Gemini API Key')).not.toBeInTheDocument();
      // The Groq key's link goes to the welcome page, which walks through creating one.
      expect(screen.getByRole('link', { name: '如何建立 Groq API Key？' }))
        .toHaveAttribute('href', 'onboarding.html');
      // With Whisper the viewer picks the translator; Chrome's is the default.
      const translator = screen.getByLabelText('翻譯服務');
      expect(translator).toBeEnabled();
      expect(translator).toHaveValue('chrome');
      expect([...translator.querySelectorAll('option')].map((option) => option.textContent))
        .toEqual(['Chrome 內建翻譯', 'Groq（Qwen）']);
    });

    it('asks for the Groq permission and key when Groq (Qwen) translates for Local Whisper', async () => {
      const api = readAheadApi({ readAheadRecognizer: 'local' });
      render(<PopupApp api={api} />);
      expect(screen.queryByLabelText('Groq API Key')).not.toBeInTheDocument();

      fireEvent.change(await screen.findByLabelText('翻譯服務'), { target: { value: 'groq' } });

      await waitFor(() => expect(api.saveSettings).toHaveBeenCalledWith(
        expect.objectContaining({ readAheadTranslator: 'groq' }),
      ));
      expect(api.requestPermission).toHaveBeenCalledWith('groq');
      expect(screen.getByLabelText('Groq API Key')).toBeInTheDocument();
      expect(screen.getByText(/用 Groq 上的 Qwen 語言模型翻譯/)).toBeVisible();
    });

    it("keeps Chrome's built-in translation when the Groq permission is declined", async () => {
      const api = readAheadApi(
        { readAheadRecognizer: 'local' },
        { requestPermission: vi.fn().mockResolvedValue(false) },
      );
      render(<PopupApp api={api} />);

      fireEvent.change(await screen.findByLabelText('翻譯服務'), { target: { value: 'groq' } });

      expect(await screen.findByText('Groq（Qwen）需要連線到 api.groq.com 的權限。')).toBeVisible();
      expect(api.saveSettings).not.toHaveBeenCalled();
    });

    it('stays on Local Whisper when the Groq permission is declined', async () => {
      const api = readAheadApi({}, { requestPermission: vi.fn().mockResolvedValue(false) });
      render(<PopupApp api={api} />);

      fireEvent.change(await screen.findByLabelText('語音辨識'), { target: { value: 'groq' } });

      expect(await screen.findByText('Groq Whisper 需要連線到 api.groq.com 的權限。')).toBeVisible();
      expect(api.saveSettings).not.toHaveBeenCalled();
    });

    it("shows the automatic web translation where Chrome's cannot translate the languages", async () => {
      const api = readAheadApi(
        { geminiTargetLanguage: 'zu', readAheadRecognizer: 'groq' },
        { chromeTranslatorStatus: vi.fn().mockResolvedValue('unavailable') },
      );
      render(<PopupApp api={api} />);

      expect(await screen.findByRole('option', { name: 'Google 網頁翻譯（自動）' })).toBeInTheDocument();
      expect(screen.getByText(/Chrome 內建翻譯不支援這組語言，會自動改用 Google 網頁翻譯/))
        .toBeVisible();
      // With auto-detect, English is the pair worth probing.
      expect(api.chromeTranslatorStatus).toHaveBeenCalledWith('en', 'zu');
    });

    it('says why when this computer has no built-in Translator at all', async () => {
      render(<PopupApp api={readAheadApi(
        { readAheadRecognizer: 'groq' },
        { chromeTranslatorStatus: vi.fn().mockResolvedValue('unsupported') },
      )} />);
      expect(await screen.findByText(/這台電腦無法使用 Chrome 內建翻譯/)).toBeVisible();
    });

    it("starts the language-pack download when a Whisper recognizer is chosen and Chrome's needs one", async () => {
      const api = readAheadApi({}, { chromeTranslatorStatus: vi.fn().mockResolvedValue('downloadable') });
      render(<PopupApp api={api} />);

      fireEvent.change(await screen.findByLabelText('語音辨識'), { target: { value: 'groq' } });

      await waitFor(() => expect(api.prepareChromeTranslator).toHaveBeenCalledWith('en', 'zh-Hant'));
    });

    it('starts the download from the start click too, and not when the pack is there', async () => {
      const api = readAheadApi(
        { groqApiKey: 'gq', readAheadRecognizer: 'groq' },
        { chromeTranslatorStatus: vi.fn().mockResolvedValue('downloadable') },
      );
      render(<PopupApp api={api} />);
      fireEvent.click(await screen.findByRole('switch', { name: '開始即時字幕' }));
      await waitFor(() => expect(api.prepareChromeTranslator).toHaveBeenCalledOnce());

      const ready = readAheadApi({ groqApiKey: 'gq', readAheadRecognizer: 'groq' });
      render(<PopupApp api={ready} />);
      fireEvent.click((await screen.findAllByRole('switch', { name: '開始即時字幕' })).at(-1)!);
      await waitFor(() => expect(ready.start).toHaveBeenCalledOnce());
      expect(ready.prepareChromeTranslator).not.toHaveBeenCalled();
    });

    it('notes that caption tracks come first, and readies Chrome\'s translator for them', async () => {
      const api = readAheadApi(
        { groqApiKey: 'gq', readAheadRecognizer: 'groq' },
        { chromeTranslatorStatus: vi.fn().mockResolvedValue('downloadable') },
      );
      render(<PopupApp api={api} />);
      expect(await screen.findByText(/影片有上傳者提供的字幕時優先使用/)).toBeVisible();
      fireEvent.click(screen.getByRole('switch', { name: '開始即時字幕' }));
      await waitFor(() => expect(api.prepareChromeTranslator).toHaveBeenCalledWith('en', 'zh-Hant'));
    });

    it('offers caption tracks and word highlight as read-ahead switches, both on by default', async () => {
      const api = readAheadApi({ readAheadRecognizer: 'groq' });
      render(<PopupApp api={api} />);
      const captions = await screen.findByLabelText('優先使用影片字幕軌');
      const highlight = screen.getByLabelText('逐字標示');
      expect(captions).toBeChecked();
      expect(highlight).toBeChecked();

      fireEvent.click(highlight);
      await waitFor(() => expect(api.saveSettings).toHaveBeenLastCalledWith(
        expect.objectContaining({ wordHighlight: false }),
      ));
      fireEvent.click(captions);
      await waitFor(() => expect(api.saveSettings).toHaveBeenLastCalledWith(
        expect.objectContaining({ preferCaptionTracks: false }),
      ));

      fireEvent.change(screen.getByLabelText('翻譯模式'), { target: { value: 'gemini' } });
      expect(screen.queryByLabelText('逐字標示')).not.toBeInTheDocument();
    });

    it('offers Local Whisper with its model, downloading only after the size is shown', async () => {
      const api = readAheadApi({ readAheadRecognizer: 'local' });
      render(<PopupApp api={api} />);

      expect(await screen.findByLabelText('本地模型')).toHaveValue('turbo');
      const download = await screen.findByRole('button', { name: '下載模型（566 MB）' });
      expect(api.downloadLocalWhisper).not.toHaveBeenCalled();
      fireEvent.click(download);
      expect(api.downloadLocalWhisper).toHaveBeenCalledWith('turbo');

      fireEvent.change(screen.getByLabelText('本地模型'), { target: { value: 'small' } });
      expect(await screen.findByRole('button', { name: '下載模型（325 MB）' })).toBeVisible();
      // No key is asked for.
      expect(screen.queryByLabelText('Groq API Key')).not.toBeInTheDocument();
    });

    it('shows the download, then the downloaded model with a way to delete it', async () => {
      let report: (download: unknown) => void = () => undefined;
      const api = readAheadApi({ readAheadRecognizer: 'local' }, {
        watchLocalWhisperDownload: vi.fn((onChange) => { report = onChange; return () => undefined; }),
      });
      render(<PopupApp api={api} />);
      await screen.findByLabelText('本地模型');
      act(() => report({ loadedMB: 120, model: 'turbo', state: 'downloading', totalMB: 566, updatedAt: Date.now() }));
      expect(await screen.findByText(/下載中… 120 \/ 566 MB/)).toBeVisible();

      vi.mocked(api.localWhisperCached).mockResolvedValue(true);
      act(() => report({ loadedMB: 566, model: 'turbo', state: 'done', totalMB: 566, updatedAt: Date.now() }));
      fireEvent.click(await screen.findByRole('button', { name: '刪除已下載的模型' }));
      await waitFor(() => expect(api.deleteLocalWhisper).toHaveBeenCalledWith('turbo'));
      expect(await screen.findByRole('button', { name: '下載模型（566 MB）' })).toBeVisible();
    });

    it('offers the download again when a download stopped reporting', async () => {
      const stalled = { loadedMB: 394, model: 'turbo', state: 'downloading', totalMB: 566, updatedAt: Date.now() - 180_000 };
      const api = readAheadApi({ readAheadRecognizer: 'local' }, {
        watchLocalWhisperDownload: vi.fn((onChange) => { onChange(stalled); return () => undefined; }),
      });
      render(<PopupApp api={api} />);
      expect(await screen.findByRole('button', { name: '下載模型（566 MB）' })).toBeVisible();
      expect(screen.getByText('下載失敗，請檢查網路後重試。')).toBeVisible();
      expect(screen.queryByText(/下載中…/)).not.toBeInTheDocument();
    });

    it('will not start Local Whisper before its model is downloaded', async () => {
      const api = readAheadApi({ readAheadRecognizer: 'local' });
      render(<PopupApp api={api} />);
      fireEvent.click(await screen.findByRole('switch', { name: '開始即時字幕' }));
      expect(await screen.findByText('請先下載本地 Whisper 模型。')).toBeVisible();
      expect(api.start).not.toHaveBeenCalled();
    });

    it('cannot choose Local Whisper on a computer without WebGPU, and says why', async () => {
      render(<PopupApp api={readAheadApi({ readAheadRecognizer: 'groq' }, { webGpuAvailable: vi.fn().mockResolvedValue(false) })} />);
      expect(await screen.findByText(/無法使用 WebGPU/)).toBeVisible();
      expect(screen.getByRole('option', { name: '本地 Whisper（在這台電腦執行）' })).toBeDisabled();
    });

    it('names the missing key and checks the Groq permission before starting', async () => {
      const api = readAheadApi({ readAheadRecognizer: 'groq' });
      render(<PopupApp api={api} />);
      fireEvent.click(await screen.findByRole('switch', { name: '開始即時字幕' }));
      expect(await screen.findByText('請先輸入 Groq API Key。')).toBeVisible();
      expect(api.start).not.toHaveBeenCalled();
    });

    it('starts once the chosen services have their keys and Groq its permission', async () => {
      const api = readAheadApi({
        groqApiKey: 'gq', readAheadRecognizer: 'groq',
      });
      render(<PopupApp api={api} />);
      fireEvent.click(await screen.findByRole('switch', { name: '開始即時字幕' }));
      await waitFor(() => expect(api.start).toHaveBeenCalledOnce());
      expect(api.requestPermission).toHaveBeenCalledWith('groq');
    });
  });

  it('tells the viewer to use Gemini live when read-ahead cannot run on the page', async () => {
    render(
      <PopupApp
        api={createApi({
          loadSettings: vi.fn().mockResolvedValue({
            ...DEFAULT_SETTINGS,
            geminiApiKey: 'gm',
            transcriber: 'gemini-read-ahead',
          }),
          status: vi.fn().mockResolvedValue({
            error: 'read_ahead_unsupported',
            state: 'error',
            tabId: 42,
          }),
        })}
      />,
    );

    expect(await screen.findByText('此網站不支援預讀模式，請改用 Gemini live')).toBeVisible();
  });

  it('needs only the Gemini key once Gemini is the chosen provider', async () => {
    render(
      <PopupApp
        api={createApi({
          loadSettings: vi.fn().mockResolvedValue({
            ...DEFAULT_SETTINGS,
            geminiApiKey: 'gm',
            transcriber: 'gemini',
          }),
        })}
      />,
    );

    expect(await screen.findByText('API Key 已設定')).toBeVisible();
  });

  it('tells a user moved off Deepgram why it asks for a Gemini key', async () => {
    render(<PopupApp api={createApi({
      takeDeepgramRemovedNotice: vi.fn().mockResolvedValue(true),
    })} />);

    const notice = await screen.findByText(/已不再支援 Deepgram，字幕已改用 Gemini live/);
    expect(within(notice.closest<HTMLElement>('[role="status"]')!).getByRole('link', {
      name: '如何建立 Gemini API Key？',
    })).toHaveAttribute('href', 'gemini-guide.html');
  });

  it('shows no Deepgram notice otherwise', async () => {
    render(<PopupApp api={createApi()} />);
    await screen.findByLabelText('Gemini API Key');
    expect(screen.queryByText(/Deepgram/)).not.toBeInTheDocument();
  });

  it('keeps the layout sliders usable while a session runs', async () => {
    render(
      <PopupApp
        api={createApi({
          status: vi.fn().mockResolvedValue({ state: 'running', tabId: 42 }),
        })}
      />,
    );

    expect(await screen.findByLabelText('背景透明度')).toBeEnabled();
  });

  it('allows stopping while the initial provider connection is pending', async () => {
    let releaseStart!: (status: { state: 'running'; tabId: number }) => void;
    const api = createApi({
      loadSettings: vi.fn().mockResolvedValue({
        ...DEFAULT_SETTINGS,
        geminiApiKey: 'gm',
      }),
      start: vi.fn().mockReturnValue(
        new Promise((resolve) => { releaseStart = resolve; }),
      ),
    });
    render(<PopupApp api={api} />);
    fireEvent.click(await screen.findByRole('switch', { name: '開始即時字幕' }));

    const stop = await screen.findByRole('switch', { name: '停止字幕' });
    expect(stop).toBeEnabled();
    await waitFor(() => expect(api.start).toHaveBeenCalledOnce());
    fireEvent.click(stop);
    await waitFor(() => expect(api.stop).toHaveBeenCalledOnce());

    releaseStart({ state: 'running', tabId: 42 });
    expect(await screen.findByRole('switch', { name: '開始即時字幕' })).not.toBeChecked();
  });
});

describe('PopupApp on a new install', () => {
  it('starts in read-ahead mode and asks only for the Groq key, linking to the welcome page', async () => {
    render(<PopupApp api={createApi({ loadSettings: vi.fn().mockResolvedValue(INSTALL_DEFAULTS) })} />);

    expect(await screen.findByLabelText('Groq API Key')).toBeVisible();
    expect(screen.queryByLabelText('Gemini API Key')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: '如何建立 Groq API Key？' })).toHaveAttribute('href', 'onboarding.html');
    expect(screen.queryByRole('link', { name: '如何建立 Gemini API Key？' })).not.toBeInTheDocument();
  });

  it('puts the Groq key right under the speech recognizer, before the translator', async () => {
    render(<PopupApp api={createApi({ loadSettings: vi.fn().mockResolvedValue(INSTALL_DEFAULTS) })} />);

    const key = await screen.findByLabelText('Groq API Key');
    const recognizer = document.getElementById('recognizer')!;
    const translator = document.getElementById('translator')!;
    expect(recognizer.compareDocumentPosition(key) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(key.compareDocumentPosition(translator) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('hides the Groq key under the recognizer with Local Whisper, showing it under a Groq translator only', async () => {
    const local = { ...INSTALL_DEFAULTS, readAheadRecognizer: 'local' } as const;
    const { unmount } = render(<PopupApp api={createApi({
      loadSettings: vi.fn().mockResolvedValue({ ...local, readAheadTranslator: 'chrome' }),
    })} />);
    await screen.findByLabelText(/翻譯服務/);
    expect(screen.queryByLabelText('Groq API Key')).not.toBeInTheDocument();
    unmount();

    render(<PopupApp api={createApi({
      loadSettings: vi.fn().mockResolvedValue({ ...local, readAheadTranslator: 'groq' }),
    })} />);
    const key = await screen.findByLabelText('Groq API Key');
    const translator = document.getElementById('translator')!;
    expect(translator.compareDocumentPosition(key) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('links a missing Groq key at start to the welcome page', async () => {
    render(<PopupApp api={createApi({ loadSettings: vi.fn().mockResolvedValue(INSTALL_DEFAULTS) })} />);

    fireEvent.click(await screen.findByRole('switch'));

    const status = (await screen.findByText(/請先輸入 Groq API Key/)).closest<HTMLElement>('[role="status"]')!;
    expect(within(status).getByRole('link', { name: '如何建立 Groq API Key？' })).toHaveAttribute('href', 'onboarding.html');
  });
});

describe('PopupApp rating card', () => {
  const afterFirstTab = {
    ...INITIAL_RATING_PROMPT,
    recentTabIds: [1],
    started: true,
    tabCount: 1,
  };

  function ratingApi(overrides: Partial<PopupApi> = {}) {
    return createApi({
      authorizeCurrentTab: vi.fn().mockResolvedValue({ authorized: true, tabId: 2 }),
      loadRatingPrompt: vi.fn().mockResolvedValue(afterFirstTab),
      ...overrides,
    });
  }

  it('asks for a rating when a second tab is authorized after the first session', async () => {
    const api = ratingApi();
    render(<PopupApp api={api} />);

    expect(await screen.findByRole('heading', { name: '雙語即時字幕翻譯好用嗎？' })).toBeVisible();
    expect(api.saveRatingPrompt).toHaveBeenCalledWith(
      expect.objectContaining({ recentTabIds: [1, 2], tabCount: 2 }),
    );
  });

  it('stays quiet on the first tab and on tabs it could not authorize', async () => {
    const first = createApi({
      authorizeCurrentTab: vi.fn().mockResolvedValue({ authorized: true, tabId: 1 }),
    });
    const { unmount } = render(<PopupApp api={first} />);
    await screen.findByLabelText('Gemini API Key');
    expect(screen.queryByText('雙語即時字幕翻譯好用嗎？')).not.toBeInTheDocument();
    unmount();

    render(
      <PopupApp
        api={ratingApi({
          authorizeCurrentTab: vi.fn().mockResolvedValue({ authorized: false, tabId: 2 }),
        })}
      />,
    );
    await screen.findByLabelText('Gemini API Key');
    expect(screen.queryByText('雙語即時字幕翻譯好用嗎？')).not.toBeInTheDocument();
  });

  const openForm = async () => {
    fireEvent.click(await screen.findByRole('button', { name: '回報問題' }));
    return screen.getByLabelText('哪裡可以做得更好？');
  };

  it('asks for a store rating or feedback, with no stars of its own', async () => {
    const api = ratingApi();
    render(<PopupApp api={api} />);

    const card = (await screen.findByRole('heading', { name: '雙語即時字幕翻譯好用嗎？' })).closest('section')!;
    expect(within(card).getByRole('link', { name: '到商店評分' })).toHaveAttribute(
      'href',
      'https://chromewebstore.google.com/detail/ehgfnhdncllgdojcgchaehioknjloikn/reviews',
    );
    expect(within(card).getByRole('button', { name: '回報問題' })).toBeVisible();
    expect(within(card).queryByText('★')).not.toBeInTheDocument();
    expect(api.sendFeedback).not.toHaveBeenCalled();
  });

  it('opening the store finishes the prompt and sends nothing', async () => {
    const api = ratingApi();
    render(<PopupApp api={api} />);
    const card = (await screen.findByRole('heading', { name: '雙語即時字幕翻譯好用嗎？' })).closest('section')!;

    const store = within(card).getByRole('link', { name: '到商店評分' });
    expect(store).toHaveAttribute('target', '_blank');
    fireEvent.click(store);

    expect(screen.queryByText('雙語即時字幕翻譯好用嗎？')).not.toBeInTheDocument();
    expect(api.sendFeedback).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(api.saveRatingPrompt).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'done' })),
    );
  });

  it('offers the four choices under "what could be better?" and needs one to send', async () => {
    render(<PopupApp api={ratingApi()} />);
    const select = await openForm();

    expect([...select.querySelectorAll('option')].map((option) => option.textContent)).toEqual([
      '請選擇',
      '字幕翻譯不精準',
      '字幕延遲',
      'UI 介面不友善',
      '其他',
    ]);
    expect(select).toHaveValue('');
    expect(screen.getByRole('button', { name: '送出' })).toBeDisabled();
  });

  it.each([
    ['字幕翻譯不精準', 'inaccurate'],
    ['字幕延遲', 'delay'],
    ['UI 介面不友善', 'ui'],
  ])('choosing "%s" sends that choice with no text box and no stars', async (label, issue) => {
    const api = ratingApi();
    render(<PopupApp api={api} />);
    const select = await openForm();

    fireEvent.change(select, { target: { value: issue } });
    expect(select).toHaveDisplayValue(label);
    expect(document.querySelector('.rating-card textarea')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '送出' }));

    await screen.findByText('謝謝你的回饋！');
    expect(api.sendFeedback).toHaveBeenCalledWith({
      issue,
      message: '',
      provider: 'gemini',
      uiLanguage: 'zh-Hant-TW',
      version: '1.4.0',
    });
    await waitFor(() =>
      expect(api.saveRatingPrompt).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'done' })),
    );
  });

  it('choosing "other" reveals a text box and sends what is typed', async () => {
    const api = ratingApi();
    render(<PopupApp api={api} />);
    fireEvent.change(await openForm(), { target: { value: 'other' } });

    fireEvent.change(screen.getByLabelText('請說明'), { target: { value: '想要更大的字' } });
    fireEvent.click(screen.getByRole('button', { name: '送出' }));

    await screen.findByText('謝謝你的回饋！');
    expect(api.sendFeedback).toHaveBeenCalledWith({
      issue: 'other',
      message: '想要更大的字',
      provider: 'gemini',
      uiLanguage: 'zh-Hant-TW',
      version: '1.4.0',
    });
  });

  it('"other" with nothing typed asks for a description instead of sending', async () => {
    const api = ratingApi();
    render(<PopupApp api={api} />);
    fireEvent.change(await openForm(), { target: { value: 'other' } });

    fireEvent.click(screen.getByRole('button', { name: '送出' }));

    expect(screen.getByRole('alert')).toHaveTextContent('請說明遇到的問題。');
    expect(api.sendFeedback).not.toHaveBeenCalled();
  });

  it('hides the text box again and drops its text when switching away from "other"', async () => {
    const api = ratingApi();
    render(<PopupApp api={api} />);
    const select = await openForm();

    fireEvent.change(select, { target: { value: 'other' } });
    fireEvent.change(screen.getByLabelText('請說明'), { target: { value: '不要送出這段' } });
    fireEvent.change(select, { target: { value: 'delay' } });

    expect(screen.queryByLabelText('請說明')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '送出' }));
    await screen.findByText('謝謝你的回饋！');
    expect(api.sendFeedback).toHaveBeenCalledWith(
      expect.objectContaining({ issue: 'delay', message: '' }),
    );
  });

  it('keeps the text and offers a retry when sending fails', async () => {
    const api = ratingApi({ sendFeedback: vi.fn().mockRejectedValue(new TypeError('offline')) });
    render(<PopupApp api={api} />);
    fireEvent.change(await openForm(), { target: { value: 'other' } });
    fireEvent.change(screen.getByLabelText('請說明'), { target: { value: '無法啟動' } });
    fireEvent.click(screen.getByRole('button', { name: '送出' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('送出失敗');
    expect(screen.getByLabelText('哪裡可以做得更好？')).toHaveValue('other');
    expect(screen.getByLabelText('請說明')).toHaveValue('無法啟動');
    expect(screen.getByRole('button', { name: '重試' })).toBeEnabled();
    expect(api.saveRatingPrompt).not.toHaveBeenCalledWith(expect.objectContaining({ status: 'done' }));
  });

  it('closing the form unsent snoozes, like "later"', async () => {
    const api = ratingApi();
    render(<PopupApp api={api} />);
    await openForm();

    fireEvent.click(screen.getByRole('button', { name: '關閉' }));

    expect(screen.queryByText('雙語即時字幕翻譯好用嗎？')).not.toBeInTheDocument();
    expect(api.sendFeedback).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(api.saveRatingPrompt).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'snoozed' })),
    );
  });

  it('snoozes on "later" and hides the card', async () => {
    const api = ratingApi();
    render(<PopupApp api={api} />);

    fireEvent.click(await screen.findByRole('button', { name: '稍後再說' }));

    expect(screen.queryByText('雙語即時字幕翻譯好用嗎？')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(api.saveRatingPrompt).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'snoozed' })),
    );
  });

  it('keeps a store rating link in the footer, even with no prompt showing', async () => {
    render(<PopupApp api={createApi()} />);

    const footer = (await screen.findByRole('link', { name: '官網' })).closest('footer')!;
    expect(within(footer).getByRole('link', { name: '到商店評分' })).toHaveAttribute(
      'href',
      'https://chromewebstore.google.com/detail/ehgfnhdncllgdojcgchaehioknjloikn/reviews',
    );
    expect(screen.queryByText('雙語即時字幕翻譯好用嗎？')).not.toBeInTheDocument();
  });

  it('links to the Chinese website from the footer', async () => {
    render(<PopupApp api={createApi()} />);

    expect(await screen.findByRole('link', { name: '官網' })).toHaveAttribute(
      'href',
      'https://irvingdp.github.io/live-translator-chrome-ext/zh-tw/',
    );
  });
});
