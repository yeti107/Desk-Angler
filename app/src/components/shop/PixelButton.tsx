import type { CSSProperties, ReactNode, Ref } from "react";
import type { ButtonArt } from "./shopArt";

// A button drawn from the sell kit's art: one image per state (normal, hover,
// pressed, disabled). Keyboard focus shows the hover art. The label is app
// text and drops 2 px (1 UI px) while pressed. Sizes are screen px.

type PixelButtonProps = {
  art: ButtonArt;
  width: number;
  height: number;
  label?: ReactNode;
  ariaLabel?: string;
  className?: string;
  style?: CSSProperties;
  disabled?: boolean;
  autoFocus?: boolean;
  buttonRef?: Ref<HTMLButtonElement>;
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  onPointerDown?: (event: React.PointerEvent<HTMLButtonElement>) => void;
  onPointerUp?: () => void;
  onPointerLeave?: () => void;
};

function PixelButton({
  art,
  width,
  height,
  label,
  ariaLabel,
  className,
  style,
  disabled,
  autoFocus,
  buttonRef,
  onClick,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
}: PixelButtonProps) {
  return (
    <button
      ref={buttonRef}
      type="button"
      className={`fs-btn${className ? ` ${className}` : ""}`}
      aria-label={ariaLabel}
      disabled={disabled}
      autoFocus={autoFocus}
      onClick={onClick}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerLeave}
      onPointerCancel={onPointerUp}
      style={
        {
          ...style,
          width,
          height,
          "--btn-normal": `url("${art.normal}")`,
          "--btn-hover": `url("${art.hover}")`,
          "--btn-pressed": `url("${art.pressed}")`,
          "--btn-disabled": `url("${art.disabled ?? art.normal}")`,
        } as CSSProperties
      }
    >
      {label !== undefined && <span className="fs-btn-label">{label}</span>}
    </button>
  );
}

export default PixelButton;
