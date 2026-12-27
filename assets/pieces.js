// Chess.com Neo 风格本地 SVG 矢量棋子库（零外部 CDN，支持任意尺寸无损缩放）
window.CHESS_PIECES_SVG = {
  P: `<svg viewBox="0 0 45 45" xmlns="http://www.w3.org/2000/svg">
    <path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z"
      fill="#ffffff" stroke="#2c2b29" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M12.5 38h20c-.3-4.2-2.2-8.2-4.8-10.3-.9.5-2.8.8-5.2.8s-4.3-.3-5.2-.8c-2.6 2.1-4.5 6.1-4.8 10.3z"
      fill="#e6e6e6" opacity="0.55"/>
  </svg>`,

  p: `<svg viewBox="0 0 45 45" xmlns="http://www.w3.org/2000/svg">
    <path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z"
      fill="#474440" stroke="#1f1e1c" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M17.5 37h14c-.3-3.8-1.8-7.4-4-9.5-1.1.4-2.5.7-4.5.7-2.2 0-3.7-.3-4.8-.8 1.2 2.4.9 6.6-.7 9.6z"
      fill="#2e2c29" opacity="0.45"/>
  </svg>`,

  R: `<svg viewBox="0 0 45 45" xmlns="http://www.w3.org/2000/svg">
    <g fill="#ffffff" stroke="#2c2b29" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5"/>
      <path d="M34 14l-3 3H14l-3-3"/>
      <path d="M31 17v12.5H14V17"/>
      <path d="M31 29.5l1.5 2.5h-20l1.5-2.5"/>
      <path d="M11 14h23" fill="none"/>
    </g>
    <rect x="23" y="18" width="7" height="10.5" fill="#e2e2e2" opacity="0.55"/>
  </svg>`,

  r: `<svg viewBox="0 0 45 45" xmlns="http://www.w3.org/2000/svg">
    <g fill="#474440" stroke="#1f1e1c" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M9 39h27v-3H9v3zM12.5 32l1.5-2.5h17l1.5 2.5h-20zM12 36v-4h21v4H12z"/>
      <path d="M14 29.5v-13h17v13H14z"/>
      <path d="M14 16.5L11 14h23l-3 2.5H14zM11 14V9h4v2h5V9h5v2h5V9h4v5H11z"/>
      <path d="M12 35.5h21M13 31.5h19M14 29.5h17M14 16.5h17M11 14h23" fill="none" stroke="#8c8882" stroke-width="1"/>
    </g>
  </svg>`,

  N: `<svg viewBox="0 0 45 45" xmlns="http://www.w3.org/2000/svg">
    <g stroke="#2c2b29" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <!-- 战马雕塑主体（无五官，硬朗骑士轮廓，底宽 12~33.5 居中落于底座上） -->
      <path d="M12 34c.7-6 4.4-9.3 6.6-12.5.8-1.2.4-2.4-.8-2l-4.4 1.7c-1.3.5-2.8.1-3.5-1.1l-1.3-2.2c-.7-1.1-.4-2.5.7-3.3l8.2-6.2 1.1-2.8c.3-.8 1.4-1 2-.3l2.4 2.8c5.1.5 9.5 4.3 10.8 10.1 1 4.6.7 10.3-.3 15.8H12z"
        fill="#ffffff"/>
      <!-- 颈部与鬃毛力量感切面阴影（严格贴合右背轮廓） -->
      <path d="M22.4 9.5c4.3.8 7.8 4.1 9 9 .9 3.7.7 8.4-.2 14.3h-4.3c1-5.5 1.1-10.7-.2-14.8-1-3.3-2.6-6-4.3-8.5z"
        fill="#dcdad5" stroke="none"/>
      <!-- 胸颈立体折线 -->
      <path d="M19.2 21.1c2.2-1.6 3.8-4 4.5-6.7" fill="none" stroke="#2c2b29" stroke-width="1.5"/>
      <!-- 居中稳重底座（左右严格对称 x=9.5~35.5，中心 22.5） -->
      <path d="M9.5 39h26v-3.2c0-1-.8-1.8-1.8-1.8H11.3c-1 0-1.8.8-1.8 1.8V39z" fill="#ffffff"/>
      <path d="M11 36.2h23" fill="none" stroke="#dcdad5" stroke-width="1.2"/>
    </g>
  </svg>`,

  n: `<svg viewBox="0 0 45 45" xmlns="http://www.w3.org/2000/svg">
    <g stroke="#1f1e1c" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <!-- 战马雕塑主体（无五官，硬朗骑士轮廓，底宽 12~33.5 居中落于底座上） -->
      <path d="M12 34c.7-6 4.4-9.3 6.6-12.5.8-1.2.4-2.4-.8-2l-4.4 1.7c-1.3.5-2.8.1-3.5-1.1l-1.3-2.2c-.7-1.1-.4-2.5.7-3.3l8.2-6.2 1.1-2.8c.3-.8 1.4-1 2-.3l2.4 2.8c5.1.5 9.5 4.3 10.8 10.1 1 4.6.7 10.3-.3 15.8H12z"
        fill="#474440"/>
      <!-- 颈部与鬃毛力量感切面阴影（严格贴合右背轮廓） -->
      <path d="M22.4 9.5c4.3.8 7.8 4.1 9 9 .9 3.7.7 8.4-.2 14.3h-4.3c1-5.5 1.1-10.7-.2-14.8-1-3.3-2.6-6-4.3-8.5z"
        fill="#2c2a27" stroke="none"/>
      <!-- 胸颈立体高光线 -->
      <path d="M19.2 21.1c2.2-1.6 3.8-4 4.5-6.7" fill="none" stroke="#9e9a93" stroke-width="1.4"/>
      <!-- 居中稳重底座（左右严格对称 x=9.5~35.5，中心 22.5） -->
      <path d="M9.5 39h26v-3.2c0-1-.8-1.8-1.8-1.8H11.3c-1 0-1.8.8-1.8 1.8V39z" fill="#474440"/>
      <path d="M11.5 36h22" fill="none" stroke="#8c8882" stroke-width="1"/>
    </g>
  </svg>`,

  B: `<svg viewBox="0 0 45 45" xmlns="http://www.w3.org/2000/svg">
    <g fill="#ffffff" stroke="#2c2b29" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z"/>
      <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/>
      <circle cx="22.5" cy="8" r="2.5"/>
      <path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" fill="none"/>
    </g>
  </svg>`,

  b: `<svg viewBox="0 0 45 45" xmlns="http://www.w3.org/2000/svg">
    <g fill="#474440" stroke="#1f1e1c" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z"/>
      <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/>
      <circle cx="22.5" cy="8" r="2.5"/>
      <path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" fill="none" stroke="#cfccc7" stroke-width="1.4"/>
    </g>
  </svg>`,

  Q: `<svg viewBox="0 0 45 45" xmlns="http://www.w3.org/2000/svg">
    <g fill="#ffffff" stroke="#2c2b29" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="6" cy="12" r="2.5"/>
      <circle cx="14" cy="9" r="2.5"/>
      <circle cx="22.5" cy="8" r="2.5"/>
      <circle cx="31" cy="9" r="2.5"/>
      <circle cx="39" cy="12" r="2.5"/>
      <path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z"/>
      <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"/>
      <path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none"/>
    </g>
  </svg>`,

  q: `<svg viewBox="0 0 45 45" xmlns="http://www.w3.org/2000/svg">
    <g fill="#474440" stroke="#1f1e1c" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="6" cy="12" r="2.5"/>
      <circle cx="14" cy="9" r="2.5"/>
      <circle cx="22.5" cy="8" r="2.5"/>
      <circle cx="31" cy="9" r="2.5"/>
      <circle cx="39" cy="12" r="2.5"/>
      <path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z"/>
      <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"/>
      <path d="M11 38.5a35 35 1 0 0 23 0M11 29a35 35 1 0 1 23 0M12.5 31.5h20M11.5 34.5a35 35 1 0 0 22 0" fill="none" stroke="#a6a29c" stroke-width="1.1"/>
    </g>
  </svg>`,

  K: `<svg viewBox="0 0 45 45" xmlns="http://www.w3.org/2000/svg">
    <g fill="#ffffff" stroke="#2c2b29" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M22.5 11.63V6M20 8h5" fill="none"/>
      <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"/>
      <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z"/>
      <path d="M11.5 30c5.5-3 15.5-3 21 0M11.5 33.5c5.5-3 15.5-3 21 0M11.5 37c5.5-3 15.5-3 21 0" fill="none"/>
    </g>
  </svg>`,

  k: `<svg viewBox="0 0 45 45" xmlns="http://www.w3.org/2000/svg">
    <g fill="#474440" stroke="#1f1e1c" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M22.5 11.63V6M20 8h5" fill="none"/>
      <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"/>
      <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z"/>
      <path d="M11.5 30c5.5-3 15.5-3 21 0M11.5 33.5c5.5-3 15.5-3 21 0M11.5 37c5.5-3 15.5-3 21 0" fill="none" stroke="#a6a29c" stroke-width="1.1"/>
    </g>
  </svg>`,
};


// 王所在格的终局标识，沿用着法评级的 36 × 36 圆形图标规格。
window.CHESS_RESULT_ICONS = {
  winner: `<svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
    <circle cx="18" cy="18" r="17.2" fill="#f5bd39"/>
    <path d="M7 13l6 4 5-8 5 8 6-4-2.5 10h-17z" fill="#503505" stroke="#503505" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M10.5 26.5h15" stroke="#503505" stroke-width="2.6" stroke-linecap="round"/>
    <g fill="#503505"><circle cx="7" cy="12.5" r="1.6"/><circle cx="18" cy="8.5" r="1.6"/><circle cx="29" cy="12.5" r="1.6"/></g>
  </svg>`,
  checkmate: `<svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
    <circle cx="18" cy="18" r="17.2" fill="#ca3431"/>
    <path d="M11 11l14 14M25 11L11 25" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/>
  </svg>`,
  draw: `<svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
    <circle cx="18" cy="18" r="17.2" fill="#687686"/>
    <path d="M8 11l4-3v11m-3 0h6M10 28L26 8m-5 12a3.5 3.5 0 1 1 6 2l-6 6h7"
      fill="none" stroke="#fff" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
};

// 着法评级图标
window.CHESS_GRADE_ICONS = {
  brilliant: `<svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
    <circle cx="18" cy="18" r="17.2" fill="#1baca6"/>
    <path d="M11.6 7.5h4.2l-.7 13h-2.8l-.7-13zm2.1 16a2.35 2.35 0 1 1 0 4.7 2.35 2.35 0 0 1 0-4.7zm6.5-16h4.2l-.7 13h-2.8l-.7-13zm2.1 16a2.35 2.35 0 1 1 0 4.7 2.35 2.35 0 0 1 0-4.7z" fill="#ffffff"/>
  </svg>`,

  great: `<svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
    <circle cx="18" cy="18" r="17.2" fill="#5c8bb0"/>
    <path d="M15.4 7.2h5.2l-.9 13.6h-3.4l-.9-13.6zM18 23.4a2.75 2.75 0 1 1 0 5.5 2.75 2.75 0 0 1 0-5.5z" fill="#ffffff"/>
  </svg>`,

  best: `<svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
    <circle cx="18" cy="18" r="17.2" fill="#81b64c"/>
    <path d="M18 6.4l3.3 6.9 7.6 1-5.6 5.3 1.4 7.5-6.7-3.6-6.7 3.6 1.4-7.5-5.6-5.3 7.6-1z" fill="#ffffff"/>
  </svg>`,

  excellent: `<svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
    <circle cx="18" cy="18" r="17.2" fill="#96bc4b"/>
    <path d="M9.5 18.6l5.6 5.6 11.4-11.6" fill="none" stroke="#ffffff" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,

  good: `<svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
    <circle cx="18" cy="18" r="17.2" fill="#96af8b"/>
    <path d="M10.5 18.5l5 5 10-10.2" fill="none" stroke="#ffffff" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,

  book: `<svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
    <circle cx="18" cy="18" r="17.2" fill="#a88865"/>
    <path d="M17.2 12.2c-2.3-1.4-5.4-1.8-8.7-1.4v13.8c3.3-.4 6.4 0 8.7 1.4V12.2zm1.6 0v13.8c2.3-1.4 5.4-1.8 8.7-1.4V10.8c-3.3-.4-6.4 0-8.7 1.4z" fill="#ffffff"/>
  </svg>`,

  inaccuracy: `<svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
    <circle cx="18" cy="18" r="17.2" fill="#f7c631"/>
    <path d="M8.7 13.5c0-3.3 2.5-5.6 6.1-5.6 3.5 0 5.9 2.1 5.9 5.1 0 2.3-1.2 3.7-3.1 4.9-1.1.7-1.4 1.2-1.4 2.3v.7h-3.4v-1.1c0-2 .7-3.1 2.4-4.2 1.2-.8 1.8-1.5 1.8-2.5 0-1.2-.9-2-2.2-2-1.4 0-2.3.9-2.4 2.4H8.7zm5.8 9.9a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.6zm8.3-15.4h4.1l-.7 12.8h-2.7l-.7-12.8zm2 15.4a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.6z" fill="#ffffff"/>
  </svg>`,

  mistake: `<svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
    <circle cx="18" cy="18" r="17.2" fill="#e58f2a"/>
    <path d="M11.6 13.8c0-3.7 2.9-6.2 6.8-6.2 4 0 6.7 2.3 6.7 5.6 0 2.5-1.3 4-3.4 5.3-1.3.8-1.7 1.4-1.7 2.6v.8h-3.9v-1.2c0-2.2.8-3.5 2.7-4.7 1.4-.9 2-1.6 2-2.8 0-1.3-1-2.2-2.5-2.2-1.6 0-2.6 1-2.7 2.8h-4zm6.4 10a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2z" fill="#ffffff"/>
  </svg>`,

  blunder: `<svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
    <circle cx="18" cy="18" r="17.2" fill="#ca3431"/>
    <path d="M6.8 13.9c0-3.1 2.3-5.3 5.5-5.3 3.1 0 5.3 2 5.3 4.8 0 2.1-1.1 3.4-2.8 4.5-1 .6-1.3 1.1-1.3 2.1v.7h-3.1v-1c0-1.9.7-2.9 2.2-3.9 1.1-.7 1.6-1.3 1.6-2.2 0-1.1-.8-1.8-2-1.8-1.3 0-2.1.8-2.2 2.1H6.8zm5.1 9.5a2.15 2.15 0 1 1 0 4.3 2.15 2.15 0 0 1 0-4.3zm6.7-9.5c0-3.1 2.3-5.3 5.5-5.3 3.1 0 5.3 2 5.3 4.8 0 2.1-1.1 3.4-2.8 4.5-1 .6-1.3 1.1-1.3 2.1v.7h-3.1v-1c0-1.9.7-2.9 2.2-3.9 1.1-.7 1.6-1.3 1.6-2.2 0-1.1-.8-1.8-2-1.8-1.3 0-2.1.8-2.2 2.1h-3.2zm5.1 9.5a2.15 2.15 0 1 1 0 4.3 2.15 2.15 0 0 1 0-4.3z" fill="#ffffff"/>
  </svg>`,
};
