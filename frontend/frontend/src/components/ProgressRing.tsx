import { useId } from "react";
import clsx from "clsx";

export interface ProgressRingProps {
  label: string;
  valueLabel: string;
  subLabel?: string;
  percentage: number | null; // null = metric unavailable
  colorFrom?: string;
  colorTo?: string;
  size?: number;
}

export function ProgressRing({
  label,
  valueLabel,
  subLabel,
  percentage,
  colorFrom = "#31C5FF",
  colorTo = "#326CE5",
  size = 104,
}: ProgressRingProps) {
  const gradId = useId();
  const strokeWidth = 8;
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const clamped =
    percentage === null ? 0 : Math.max(0, Math.min(100, percentage));
  const dashOffset = circ * (1 - clamped / 100);

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={colorFrom} />
              <stop offset="100%" stopColor={colorTo} />
            </linearGradient>
          </defs>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="rgba(84, 134, 220, 0.14)"
            strokeWidth={strokeWidth}
          />
          {percentage !== null && (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={`url(#${gradId})`}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={dashOffset}
              style={{
                transition: "stroke-dashoffset 0.7s cubic-bezier(0.16, 1, 0.3, 1)",
              }}
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span
            className={clsx(
              "font-mono font-bold leading-none",
              percentage === null ? "text-xs text-[#71819E]" : "text-lg text-white",
            )}
          >
            {valueLabel}
          </span>
          {subLabel && (
            <span className="mt-1 text-[10px] text-[#71819E]">{subLabel}</span>
          )}
        </div>
      </div>
      <span className="mt-2.5 text-xs font-medium text-[#A9B7D0]">{label}</span>
    </div>
  );
}
