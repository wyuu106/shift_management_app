// 筆書き風のチェック
function BrushCheck({ size }) {
  return (
    <svg
      className="brush-check"
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 100 100"
    >
      <path
        fill="currentColor"
        d="M20 50 C26 48 33 56 40 68 C50 46 64 28 84 14 C88 12 90 16 86 20 C68 38 56 58 46 82 C43 88 37 88 34 82 C29 70 24 62 18 56 C15 53 16 50 20 50Z"
      />
    </svg>
  );
}

export default BrushCheck;
