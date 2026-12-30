/**
 * The pillow the hero's cat sits on. It belongs to the hero and scrolls with
 * it; heroCat.ts says where it is and how big, and it shows only where there is
 * room for the big cat.
 */
export function CatPillow() {
  return (
    <svg className="lp-cat-pillow" viewBox="0 0 200 56" aria-hidden="true">
      <defs>
        <linearGradient id="cat-pillow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="lp-cat-pillow-top" />
          <stop offset="0.45" className="lp-cat-pillow-mid" />
          <stop offset="1" className="lp-cat-pillow-low" />
        </linearGradient>
        <radialGradient id="cat-pillow-dent">
          <stop offset="0" stopColor="black" stopOpacity="0.4" />
          <stop offset="1" stopColor="black" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path
        fill="url(#cat-pillow)"
        d="M13 5C32 10 62 9 100 9C138 9 168 10 187 5C196 3 198 9 194 14C200 26 200 38 195 47C198 53 194 56.5 187 55.5C160 56 40 56 13 55.5C6 56.5 2 53 5 47C0 38 0 26 6 14C2 9 4 3 13 5Z"
      />
      <ellipse className="lp-cat-pillow-dent" cx="100" cy="23" rx="62" ry="8" fill="url(#cat-pillow-dent)" />
      <path className="lp-cat-pillow-fold" d="M10 9C17 14 24 17 32 18M190 9C183 14 176 17 168 18M9 51C16 46 23 44 31 43M191 51C184 46 177 44 169 43" />
    </svg>
  )
}
