const paths = {
  sun: '<circle cx="12" cy="12" r="4.25"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42m-14.14 0 1.42-1.42m11.3-11.3 1.42-1.42"/>',
  moon: '<path d="M20.9 13A9 9 0 0 1 11 3.1a9 9 0 1 0 9.9 9.9Z"/>',
  upload: '<path d="M12 15V3m-5 5 5-5 5 5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4"/>',
  stack: '<path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>',
  aerial: '<path d="m2 8 10-5.5L22 8l-10 5.5zM2 12l10 5.6L22 12M2 16l10 5.6L22 16"/>',
  terrace:
    '<path d="M9 10V4.5a1 1 0 0 0-1-1H6.5a1 1 0 0 0-1 .9L5 7m10 3V4.5a1 1 0 0 1 1-1h1.5a1 1 0 0 1 1 .9L19 7M1.8 15 5 7h4l1 9m12.2-1L19 7h-4l-1 9M9.6 12.5h4.8"/><circle cx="5.8" cy="16.5" r="4.2"/><circle cx="18.2" cy="16.5" r="4.2"/>',
  home: '<path d="m2.5 11 9.5-8 9.5 8M5 9v11h5v-6h4v6h5V9"/>',
  lighthouse:
    '<path d="M5 21h14M7.5 21 9 10m7.5 11L15 10M7 10h10M9 10V5l3-2.5L15 5v5M4.8 6.7 2 5.6M4.8 8.8 2 10m17.2-3.3L22 5.6m-2.8 3.2L22 10m-13.9 7 7.5-3"/>',
  clock: '<path d="M3 11a9 9 0 1 1 2.4 7M3 5.5v5.6h5.5M12 7v5l3 2"/>',
  visible: '<path d="M2 12s3.7-7 10-7 10 7 10 7-3.7 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  hidden:
    '<path d="M3 3l18 18M10.8 5a10 10 0 0 1 1.2-.08c6.3 0 10 7.08 10 7.08a18.7 18.7 0 0 1-3.15 3.95M6.3 6.8A18.2 18.2 0 0 0 2 12s3.7 7 10 7a10 10 0 0 0 5.2-1.6M10 10a2.83 2.83 0 0 0 4 4"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  reset:
    '<path d="M8 3H4a1 1 0 0 0-1 1v4m13-5h4a1 1 0 0 1 1 1v4M3 16v4a1 1 0 0 0 1 1h4m8 0h4a1 1 0 0 0 1-1v-4"/><circle cx="12" cy="12" r="3.5"/>',
  expand: '<path d="M3 9V3h6m-6 0 6 6m6 6 6 6m-6 0h6v-6M15 3h6v6m0-6-6 6m-6 6-6 6m0-6v6h6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  arrow: '<path d="M6 18 18 6M6 6h12v12"/>',
  buildings: '<path d="M2 21h20M4 21V8h6v13m0-13V3h9v18M7 12v.5m0 3v.5M13 7h3m-3 4h3m-3 4h3"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  next: '<path d="m9 6 6 6-6 6"/>',
  back: '<path d="m15 6-6 6 6 6"/>',
  locate:
    '<circle cx="12" cy="12" r="7"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/><circle cx="12" cy="12" r="1.3"/>',
  route:
    '<path d="m7 17 2-2m2-2 2-2m2-2 2-2"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="5" r="2.5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.3 9a2.7 2.7 0 0 1 5.4 0c0 2.3-2.7 2.4-2.7 4.2M12 16.9h.01"/>',
}
export function icon(name) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
    paths[name] +
    '</svg>'
  )
}
export function setIcons() {
  for (const el of document.querySelectorAll('i[data-icon]')) el.innerHTML = icon(el.dataset.icon)
}
