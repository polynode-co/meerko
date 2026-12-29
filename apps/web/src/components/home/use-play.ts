import { type RefObject, useEffect, useState } from "react";

/** For the page's loops: "on" while the element is on screen in a visible tab, "paused" after, nothing until first seen. */
export function usePlay(ref: RefObject<HTMLElement | null>, threshold: number) {
  const [play, setPlay] = useState<"on" | "paused">();
  useEffect(() => {
    let seen = false;
    const update = () => setPlay((was) => (seen && !document.hidden ? "on" : was && "paused"));
    const io = new IntersectionObserver(
      ([e]) => {
        seen = e!.isIntersecting;
        update();
      },
      { threshold },
    );
    io.observe(ref.current!);
    document.addEventListener("visibilitychange", update);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [ref, threshold]);
  return play;
}
