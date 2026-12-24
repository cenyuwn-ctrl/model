import { useEffect, useRef, useState } from "react";
import { startNarration, type NarrationState } from "./narration";

export function useNarration(text: string) {
  const [state, setState] = useState<NarrationState>({ status: "loading" });
  const controller = useRef<ReturnType<typeof startNarration> | null>(null);
  useEffect(() => {
    if (!text) { setState({ status: "done" }); return; }
    const current = startNarration(text, setState);
    controller.current = current;
    return () => {
      current.stop();
      if (controller.current === current) controller.current = null;
    };
  }, [text]);
  const stop = () => {
    controller.current?.stop();
    controller.current = null;
    setState({ status: "done" });
  };
  return { ...state, play: () => { void controller.current?.play(); }, stop };
}
