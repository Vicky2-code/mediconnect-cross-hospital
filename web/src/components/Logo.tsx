import { Link } from "react-router-dom";

export function Logo({ inverse = false, small = false }: { inverse?: boolean; small?: boolean }) {
  return (
    <Link to="/" className="group inline-flex items-center gap-2.5">
      <span
        className={`flex items-center justify-center rounded-[2px] ${inverse ? "bg-white" : "bg-navy"} ${
          small ? "h-7 w-7" : "h-9 w-9"
        }`}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className={small ? "h-4 w-4" : "h-5 w-5"} fill={inverse ? "#003969" : "#FFFFFF"}>
          <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" />
        </svg>
      </span>
      <span className="leading-none">
        <span
          className={`block font-extrabold tracking-[-0.045em] ${inverse ? "text-white" : "text-navy"} ${
            small ? "text-[17px]" : "text-[21px]"
          }`}
        >
          MediConnect
        </span>
        <span
          className={`mt-1 block text-[8px] font-bold uppercase tracking-[0.24em] ${
            inverse ? "text-white/85" : "text-grey-light"
          }`}
        >
          Tamil Nadu network
        </span>
      </span>
    </Link>
  );
}
