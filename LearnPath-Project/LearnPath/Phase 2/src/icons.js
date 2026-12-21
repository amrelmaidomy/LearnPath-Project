// Small inline icons share the surrounding foreground color in both themes.
const icon = (() => {
  const paths = {
    simulation:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    experiments:'<path d="M9 3h6m-5 0v7l-6 9q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8"/>',
    explain:'<path d="M9 18c0-3-4-4-4-9a7 7 0 1 1 14 0c0 5-4 6-4 9Zm1 3h4m-2-3v-6l-2-2m2 2 2-2"/>',
    guide:'<circle cx="12" cy="12" r="9"/><path d="M9.4 9a2.7 2.7 0 1 1 4.1 2.3Q12 12 12 13.6m0 3v.1"/>',
    lang:'<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.3" ry="9.5"/><path d="M3 12h18"/>',
    reset:'<path d="M3 11a9 9 0 1 1 2 7M3 5v6h6"/>',
    play:'<path d="M6 4.8q0-2.2 2-1l12 7.1q1.7 1.1 0 2.2L8 20.2q-2 1.2-2-1Z" fill="currentColor" stroke="none"/>',
    pause:'<path d="M8 5v14m8-14v14" stroke-width="4"/>',
    step:'<path d="M4 5v14l11-7Zm15 0v14"/>',
    user:'<circle cx="12" cy="7.5" r="4.25"/><path d="M4.5 21v-2a4.5 4.5 0 0 1 4.5-4.5h6a4.5 4.5 0 0 1 4.5 4.5v2"/>',
    edit:'<path d="m16 4 4 4m-5-3 2-2q1-1 2 0l2 2q1 1 0 2L8 20l-6 2 2-6Z"/>',
    down:'<path d="m6 9 6 6 6-6"/>', arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
    expand:'<path d="M6 18 18 6M7 6h11v11"/>',
    arithmetic:'<path d="M3 6h7M6.5 2.5v7M14 6h7M4 15l5 5m0-5-5 5m10-4h7m-7 4h7"/>',
    fractions:'<path d="M10 3a9 9 0 1 0 11 11H10Zm4 0v7h7a8 8 0 0 0-7-7Z"/>',
    equations:'<path d="M4 9q3-5 5 0l5 8q3 5 6-1M5 19 19 5"/>',
    agents:'<rect x="3" y="7" width="18" height="13" rx="4"/><path d="M12 7V3H9M8.5 12v2m7-2v2M1 12v3m22-3v3"/>',
    notebook:'<path d="M7 3h11q2 0 2 2v14q0 2-2 2H7q-2 0-2-2V5q0-2 2-2ZM3 8h4m-4 4h4m-4 4h4m4-7h5m-5 4h3"/>',
    reward:'<path d="m12 2 3 6.2 6.8 1-4.9 4.9 1.1 7L12 18l-6.1 3.1L7 14.1 2.2 9.2 9 8.2Z"/>',
    accuracy:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    steps:'<path d="M3 20h5v-5h5v-5h5V5h3M3 5h6m-6 0v6m0-6 5 5"/>',
    chart:'<path d="M3 3v17h18M6 14l5-5 4 3 6-7"/>',
    info:'<circle cx="12" cy="12" r="9"/><path d="M12 16v-5m0-4v.2"/>',
    spark:'<path d="m10 4 2.2 6.1L18 12l-5.8 2L10 20l-2-6-6-2 6-2Zm9-3v6m-3-3h6m-3 13v4m-2-2h4"/>',
    history:'<path d="M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2"/>',
    download:'<path d="M12 3v12m-5-5 5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4"/>',
    close:'<path d="m6 6 12 12m0-12L6 18"/>', check:'<path d="m4 12 5 5L20 6"/>',
    sliders:'<path d="M3 7h4m5 0h9M3 17h10m5 0h3"/><circle cx="9.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>',
    bolt:'<path d="M14 2 4 14h7l-1 8 10-12h-7Z" fill="currentColor"/>'
  };
  return (name, size=18) => '<svg aria-hidden="true" width="'+size+'" height="'+size+
    '" class="icon icon-'+name+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+'</svg>';
})();
