/**
 * Voice notes.
 *
 * Recording uses expo-audio with metering enabled; each status update's
 * metering (dBFS, −160…0) is folded into waveform peaks the chat wire already
 * carries. The folding is pure and unit-tested; the hook is a thin shell.
 */
import { useEffect, useRef, useState } from "react";
import { RecordingPresets, getRecordingPermissionsAsync, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from "expo-audio";
import { MAX_VOICE_MS } from "@lovora/api-client";
import { downsamplePeaks, meteringToPeak } from "./peaks";

export type RecorderState = {
  recording: boolean;
  seconds: number;
  peaks: number[];
};

/**
 * One voice-note recording session. `start()` asks permission, records with
 * metering, and `stop()` resolves with the file plus its waveform; `cancel()`
 * discards. Recording is capped at the wire's MAX_VOICE_MS. The sampler polls
 * `recorder.getStatus()` — metering rides the recorder state, not the events.
 */
export function useVoiceRecorder() {
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const [state, setState] = useState<RecorderState>({ recording: false, seconds: 0, peaks: [] });
  const peaksRef = useRef<number[]>([]);
  const samplerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const capTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (samplerRef.current) clearInterval(samplerRef.current);
      if (capTimerRef.current) clearTimeout(capTimerRef.current);
    };
  }, []);

  async function start(): Promise<void> {
    if (state.recording) return;
    const permitted = (await getRecordingPermissionsAsync()).granted || (await requestRecordingPermissionsAsync()).granted;
    if (!permitted) return;
    // Recording mode only for the session; leaving it on would degrade playback.
    await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true }).catch(() => {});
    peaksRef.current = [];
    await recorder.prepareToRecordAsync({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
    recorder.record();
    setState({ recording: true, seconds: 0, peaks: [] });
    samplerRef.current = setInterval(() => {
      const status = recorder.getStatus();
      const peak = meteringToPeak(status.metering ?? null);
      peaksRef.current = [...peaksRef.current, peak];
      setState({
        recording: status.isRecording,
        seconds: Math.max(1, Math.round(status.durationMillis / 1000)),
        peaks: [...peaksRef.current],
      });
    }, 250);
    capTimerRef.current = setTimeout(() => void stop(), MAX_VOICE_MS);
  }

  async function stop(): Promise<{ uri: string; durationSec: number; peaks: number[] } | null> {
    if (!state.recording) return null;
    if (samplerRef.current) clearInterval(samplerRef.current);
    if (capTimerRef.current) clearTimeout(capTimerRef.current);
    samplerRef.current = null;
    capTimerRef.current = null;
    const durationSec = Math.max(1, Math.round(recorder.getStatus().durationMillis / 1000));
    await recorder.stop();
    void setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => {});
    setState({ recording: false, seconds: 0, peaks: [] });
    const uri = recorder.uri;
    if (!uri) return null;
    return { uri, durationSec, peaks: downsamplePeaks(peaksRef.current) };
  }

  function cancel(): void {
    if (samplerRef.current) clearInterval(samplerRef.current);
    if (capTimerRef.current) clearTimeout(capTimerRef.current);
    samplerRef.current = null;
    capTimerRef.current = null;
    void recorder.stop().catch(() => {});
    void setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => {});
    setState({ recording: false, seconds: 0, peaks: [] });
  }

  return { recorder, state, start, stop, cancel };
}
