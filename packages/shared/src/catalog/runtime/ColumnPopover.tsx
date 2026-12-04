import { useLayoutEffect, useState } from "react";
import { Popover, type PopoverProps } from "../../components/Popover";

// RAC의 collection 제출 후에 열 머리글의 실제 DOM이 생긴다.
export default function ColumnPopover({
  anchor,
  ...props
}: PopoverProps & { anchor: string }) {
  const [trigger, setTrigger] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const find = () =>
      document.querySelector<HTMLElement>(
        `[data-catalog-id="${CSS.escape(anchor)}"]`,
      );
    const initial = find();
    setTrigger(initial);
    if (initial) return;
    const observer = new MutationObserver(() => {
      const el = find();
      if (el) {
        setTrigger(el);
        observer.disconnect();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [anchor]);
  const [room, setRoom] = useState<number>();
  useLayoutEffect(() => {
    if (!trigger || props.isOpen === false) return;
    // 초기 문서에서 앞선 비동기 형제가 로드되면 머리글은 크기를 유지한 채 이동한다.
    // 열릴 수 있는 세로 공간을 갱신하면 RAC도 현재 머리글에서 방향과 좌표를 다시 구한다.
    const update = () => {
      const { top, bottom } = trigger.getBoundingClientRect();
      const viewport = trigger.ownerDocument.documentElement.clientHeight;
      setRoom(Math.max(0, Math.max(top, viewport - bottom)));
    };
    update();
    const sizes = new ResizeObserver(update);
    for (let el: HTMLElement | null = trigger; el; el = el.parentElement)
      sizes.observe(el);
    const visible = new IntersectionObserver(update, { threshold: [0, 1] });
    visible.observe(trigger);
    return () => {
      sizes.disconnect();
      visible.disconnect();
    };
  }, [trigger, props.isOpen]);
  return trigger ? (
    <Popover
      {...props}
      triggerRef={{ current: trigger }}
      maxHeight={
        room === undefined
          ? props.maxHeight
          : Math.min(room, props.maxHeight ?? room)
      }
    />
  ) : null;
}
