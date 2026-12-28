/**
 * YÊ XINH Custom Vector SVG Artwork — Unified Character Style
 * NEW YEAR 2027 (ĐINH MÙI) × LITTLE GOAT (10 consistent poses) × CUTE MICROBIOLOGY (8 characters)
 */
window.Mascots = (() => {
  /**
   * Unified Cute Little Goat ("Bé Dê Yê Xinh") across 10 poses:
   * welcome | reading | magnifying | microscope | exam | thinking | happy | encourage | celebrate | antibiotic
   */
  function goat(mood = "welcome", size = 92) {
    const eyes = {
      welcome: `<circle cx="43" cy="52" r="3.4" fill="#34221D"/><circle cx="44.2" cy="50.8" r="1.2" fill="#FFF"/>
                <circle cx="67" cy="52" r="3.4" fill="#34221D"/><circle cx="68.2" cy="50.8" r="1.2" fill="#FFF"/>`,
      happy: `<path d="M38 53 Q43 47 48 53" fill="none" stroke="#34221D" stroke-width="2.8" stroke-linecap="round"/>
              <path d="M62 53 Q67 47 72 53" fill="none" stroke="#34221D" stroke-width="2.8" stroke-linecap="round"/>`,
      celebrate: `<path d="M38 52 Q43 46 48 52" fill="none" stroke="#34221D" stroke-width="2.8" stroke-linecap="round"/>
                  <path d="M62 52 Q67 46 72 52" fill="none" stroke="#34221D" stroke-width="2.8" stroke-linecap="round"/>`,
      thinking: `<circle cx="43" cy="51" r="3.2" fill="#34221D"/><circle cx="44.2" cy="49.5" r="1.1" fill="#FFF"/>
                 <circle cx="67" cy="51" r="3.2" fill="#34221D"/><circle cx="68.2" cy="49.5" r="1.1" fill="#FFF"/>
                 <path d="M63 45 L72 44" stroke="#34221D" stroke-width="2" stroke-linecap="round"/>`,
      encourage: `<circle cx="43" cy="52" r="3.4" fill="#34221D"/><circle cx="44.2" cy="50.7" r="1.3" fill="#FFF"/>
                  <circle cx="67" cy="52" r="3.4" fill="#34221D"/><circle cx="68.2" cy="50.7" r="1.3" fill="#FFF"/>`,
      reading: `<circle cx="43" cy="53" r="2.9" fill="#34221D"/><circle cx="67" cy="53" r="2.9" fill="#34221D"/>
                <circle cx="43" cy="53" r="6.8" fill="none" stroke="#20A484" stroke-width="2"/>
                <circle cx="67" cy="53" r="6.8" fill="none" stroke="#20A484" stroke-width="2"/>
                <line x1="50" y1="53" x2="60" y2="53" stroke="#20A484" stroke-width="2"/>`,
      exam: `<circle cx="43" cy="52" r="3.2" fill="#34221D"/><circle cx="44.2" cy="50.7" r="1.1" fill="#FFF"/>
             <circle cx="67" cy="52" r="3.2" fill="#34221D"/><circle cx="68.2" cy="50.7" r="1.1" fill="#FFF"/>
             <path d="M38 45 L47 46.5 M72 45 L63 46.5" stroke="#34221D" stroke-width="1.8" stroke-linecap="round"/>`,
      microscope: `<circle cx="43" cy="52" r="3.2" fill="#34221D"/><circle cx="44.2" cy="50.8" r="1.2" fill="#FFF"/>
                   <circle cx="67" cy="52" r="3.2" fill="#34221D"/><circle cx="68.2" cy="50.8" r="1.2" fill="#FFF"/>`,
      magnifying: `<circle cx="43" cy="52" r="3.3" fill="#34221D"/><circle cx="44.2" cy="50.8" r="1.2" fill="#FFF"/>
                   <circle cx="67" cy="52" r="3.3" fill="#34221D"/><circle cx="68.2" cy="50.8" r="1.2" fill="#FFF"/>`,
      antibiotic: `<circle cx="43" cy="52" r="3.3" fill="#34221D"/><circle cx="44.2" cy="50.8" r="1.2" fill="#FFF"/>
                   <circle cx="67" cy="52" r="3.3" fill="#34221D"/><circle cx="68.2" cy="50.8" r="1.2" fill="#FFF"/>`
    };

    const mouths = {
      happy: `<path d="M49 61 Q55 68 61 61" fill="#F28BA8" stroke="#34221D" stroke-width="2" stroke-linecap="round"/>`,
      celebrate: `<path d="M49 60 Q55 69 61 60 Z" fill="#F28BA8" stroke="#34221D" stroke-width="1.8"/>`,
      thinking: `<circle cx="57" cy="62" r="2.4" fill="none" stroke="#34221D" stroke-width="2"/>`,
      exam: `<path d="M51 61.5 Q55 63.5 59 61.5" fill="none" stroke="#34221D" stroke-width="2" stroke-linecap="round"/>`,
      encourage: `<path d="M50 61 Q55 65 60 61" fill="none" stroke="#34221D" stroke-width="2.2" stroke-linecap="round"/>`,
      default: `<path d="M50 60 Q55 65.5 60 60" fill="none" stroke="#34221D" stroke-width="2.2" stroke-linecap="round"/>`
    };

    const props = {
      welcome: `
        <!-- Red Envelope (Bao Lì Xì 2027) -->
        <rect x="78" y="62" width="22" height="28" rx="4" fill="#D93B4E" stroke="#A62131" stroke-width="1.5"/>
        <path d="M78 68 Q89 75 100 68" fill="none" stroke="#F5C344" stroke-width="1.8"/>
        <circle cx="89" cy="73" r="3.5" fill="#F5C344"/>
        <!-- Hoa Mai blossom -->
        <g transform="translate(17,22) scale(0.75)">
          <circle cx="0" cy="-7" r="5" fill="#F5C344"/><circle cx="7" cy="-2" r="5" fill="#F5C344"/>
          <circle cx="4" cy="6" r="5" fill="#F5C344"/><circle cx="-4" cy="6" r="5" fill="#F5C344"/>
          <circle cx="-7" cy="-2" r="5" fill="#F5C344"/><circle cx="0" cy="0" r="3" fill="#D93B4E"/>
        </g>`,
      reading: `
        <!-- Open Microbiology Book -->
        <path d="M26 78 Q40 72 55 78 Q70 72 84 78 L84 98 Q70 92 55 98 Q40 92 26 98 Z" fill="#E5FAF4" stroke="#20A484" stroke-width="2"/>
        <line x1="55" y1="78" x2="55" y2="98" stroke="#20A484" stroke-width="1.8"/>
        <line x1="33" y1="84" x2="49" y2="85" stroke="#725A52" stroke-width="1.5" stroke-linecap="round"/>
        <line x1="33" y1="89" x2="47" y2="90" stroke="#725A52" stroke-width="1.5" stroke-linecap="round"/>
        <line x1="61" y1="85" x2="77" y2="84" stroke="#725A52" stroke-width="1.5" stroke-linecap="round"/>`,
      exam: `
        <!-- Determined Study Headband + Exam Clipboard & Pencil -->
        <path d="M31 37 Q55 30 79 37" fill="none" stroke="#D93B4E" stroke-width="4.2" stroke-linecap="round"/>
        <circle cx="55" cy="33" r="3.2" fill="#F5C344"/>
        <rect x="75" y="64" width="24" height="31" rx="4" fill="#FFF7DC" stroke="#8C6D5A" stroke-width="1.8"/>
        <rect x="82" y="61" width="10" height="5" rx="2" fill="#20A484"/>
        <path d="M80 73 H94 M80 79 H92 M80 85 H89" stroke="#624D46" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M92 84 L95 87 L101 80" fill="none" stroke="#3BA55C" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
      microscope: `
        <!-- Cute Lab Microscope on Right -->
        <rect x="74" y="92" width="26" height="6" rx="3" fill="#20A484" stroke="#12735B" stroke-width="1.5"/>
        <path d="M88 92 Q97 82 91 68" fill="none" stroke="#12735B" stroke-width="4" stroke-linecap="round"/>
        <rect x="78" y="81" width="14" height="3.5" rx="1.5" fill="#F2B938"/>
        <g transform="translate(86,62) rotate(-25)">
          <rect x="-4" y="-12" width="8" height="22" rx="3" fill="#FFFFFF" stroke="#20A484" stroke-width="2"/>
          <rect x="-5" y="-15" width="10" height="5" rx="2" fill="#D93B4E"/>
        </g>
        <circle cx="18" cy="24" r="5" fill="#E5FAF4" stroke="#20A484" stroke-width="1.5"/>
        <circle cx="18" cy="24" r="2" fill="#F28BA8"/>`,
      magnifying: `
        <!-- Lab Magnifying Glass -->
        <circle cx="88" cy="54" r="13" fill="#E5FAF4" fill-opacity="0.72" stroke="#20A484" stroke-width="3"/>
        <circle cx="88" cy="54" r="4.5" fill="#F28BA8"/>
        <circle cx="86.5" cy="53" r="1" fill="#34221D"/><circle cx="89.5" cy="53" r="1" fill="#34221D"/>
        <line x1="80" y1="65" x2="72" y2="79" stroke="#D93B4E" stroke-width="4" stroke-linecap="round"/>`,
      thinking: `
        <!-- Question Mark Bubble -->
        <circle cx="91" cy="24" r="13" fill="#FFF7DC" stroke="#F2B938" stroke-width="2"/>
        <text x="91" y="29" text-anchor="middle" font-size="16" font-weight="900" fill="#D93B4E" font-family="Nunito,sans-serif">?</text>
        <circle cx="77" cy="36" r="3" fill="#FFF7DC" stroke="#F2B938" stroke-width="1.5"/>`,
      happy: `
        <!-- Sparkling confetti & blossom -->
        <circle cx="18" cy="26" r="4" fill="#F5C344"/>
        <circle cx="92" cy="24" r="4" fill="#F28BA8"/>
        <circle cx="94" cy="48" r="3.5" fill="#F5C344"/>
        <circle cx="16" cy="52" r="3" fill="#20A484"/>`,
      encourage: `
        <!-- Warm Heart -->
        <path d="M55 96 C42 87 38 78 44 73 C48 70 53 73 55 76 C57 73 62 70 66 73 C72 78 68 87 55 96 Z" fill="#F28BA8" stroke="#D93B4E" stroke-width="1.8"/>`,
      celebrate: `
        <!-- Golden New Year Hat + Fireworks -->
        <path d="M40 24 L55 8 L70 24 Z" fill="#D93B4E" stroke="#A62131" stroke-width="1.5"/>
        <circle cx="55" cy="8" r="4" fill="#F5C344"/>
        <circle cx="16" cy="24" r="3.5" fill="#F5C344"/>
        <circle cx="94" cy="22" r="3.5" fill="#20A484"/>
        <circle cx="90" cy="38" r="2.5" fill="#F28BA8"/>
        <circle cx="20" cy="40" r="2.5" fill="#D93B4E"/>`,
      antibiotic: `
        <!-- Nurse/Med Cap + Cute Antibiotic Capsule -->
        <path d="M39 24 L43 12 L67 12 L71 24 Z" fill="#FFFFFF" stroke="#20A484" stroke-width="2"/>
        <path d="M55 14 V22 M51 18 H59" stroke="#D93B4E" stroke-width="2.4" stroke-linecap="round"/>
        <g transform="translate(86,74) rotate(-28)">
          <rect x="-13" y="-7" width="13" height="14" rx="7" fill="#D93B4E"/>
          <rect x="0" y="-7" width="13" height="14" rx="7" fill="#F5C344"/>
          <rect x="-13" y="-7" width="26" height="14" rx="7" fill="none" stroke="#34221D" stroke-width="1.6"/>
        </g>`
    };

    return `<svg width="${size}" height="${size}" viewBox="0 0 110 110" class="goat-svg" role="img" aria-label="Bé Dê Yê Xinh">
      <!-- Cute curved horns -->
      <path d="M37 31 Q29 14 41 16 Q38 23 44 28 Z" fill="#E6C29F" stroke="#9C7351" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M73 31 Q81 14 69 16 Q72 23 66 28 Z" fill="#E6C29F" stroke="#9C7351" stroke-width="1.8" stroke-linejoin="round"/>
      <!-- Floppy goat ears -->
      <ellipse cx="26" cy="43" rx="11" ry="6.5" transform="rotate(-22 26 43)" fill="#FFFDF9" stroke="#8C6D5A" stroke-width="2"/>
      <ellipse cx="26" cy="44" rx="6.5" ry="3.2" transform="rotate(-22 26 44)" fill="#FAD2DC"/>
      <ellipse cx="84" cy="43" rx="11" ry="6.5" transform="rotate(22 84 43)" fill="#FFFDF9" stroke="#8C6D5A" stroke-width="2"/>
      <ellipse cx="84" cy="44" rx="6.5" ry="3.2" transform="rotate(22 84 44)" fill="#FAD2DC"/>
      <!-- Round fluffy body -->
      <ellipse cx="55" cy="84" rx="24" ry="18" fill="#FFFDF9" stroke="#8C6D5A" stroke-width="2"/>
      <!-- Red Tết Scarf -->
      <path d="M36 70 Q55 78 74 70 L76 77 Q55 85 34 77 Z" fill="#D93B4E" stroke="#A62131" stroke-width="1.4"/>
      <circle cx="55" cy="77" r="3.4" fill="#F5C344"/>
      <!-- Round head -->
      <ellipse cx="55" cy="50" rx="27" ry="23" fill="#FFFDF9" stroke="#8C6D5A" stroke-width="2"/>
      <!-- Fluffy cloud wool tuft on forehead -->
      <path d="M41 29 Q46 21 53 26 Q58 19 64 26 Q70 23 70 30 Q62 34 55 32 Q47 34 41 29 Z" fill="#FFF7EA" stroke="#8C6D5A" stroke-width="1.6"/>
      <!-- Rosy cheeks -->
      <ellipse cx="36" cy="58" rx="5.5" ry="3.4" fill="#F9B5C6" opacity="0.74"/>
      <ellipse cx="74" cy="58" rx="5.5" ry="3.4" fill="#F9B5C6" opacity="0.74"/>
      <!-- Little nose -->
      <path d="M52 56 L58 56 L55 59 Z" fill="#E88B9D"/>
      <!-- Eyes & Mouth -->
      ${eyes[mood] || eyes.welcome}
      ${mouths[mood] || mouths.default}
      <!-- Mood Prop -->
      ${props[mood] || props.welcome}
    </svg>`;
  }

  /**
   * 8 Cute Microbiology Sidekick Characters (accurate morphology + kawaii faces!):
   * coccus | bacillus | spirochete | vibrio | virus | yeast | mold | cell
   */
  function microbe(kind = "coccus", size = 44) {
    const face = (cx, cy, s = 1) => `
      <circle cx="${cx - 4 * s}" cy="${cy}" r="${1.5 * s}" fill="#34221D"/>
      <circle cx="${cx + 4 * s}" cy="${cy}" r="${1.5 * s}" fill="#34221D"/>
      <path d="M${cx - 2.5 * s} ${cy + 3 * s} Q${cx} ${cy + 5.5 * s} ${cx + 2.5 * s} ${cy + 3 * s}" fill="none" stroke="#34221D" stroke-width="${1.3 * s}" stroke-linecap="round"/>`;

    const svgs = {
      coccus: `
        <circle cx="22" cy="18" r="10" fill="#B69BF7" stroke="#6E4ED1" stroke-width="1.8"/>
        <circle cx="38" cy="18" r="10" fill="#A688F4" stroke="#6E4ED1" stroke-width="1.8"/>
        <circle cx="17" cy="33" r="10.5" fill="#C4ADFA" stroke="#6E4ED1" stroke-width="1.8"/>
        <circle cx="43" cy="33" r="10.5" fill="#B69BF7" stroke="#6E4ED1" stroke-width="1.8"/>
        <circle cx="30" cy="34" r="12.5" fill="#9E7EF2" stroke="#5A39BD" stroke-width="2"/>
        ${face(30, 33, 1.1)}
        <circle cx="24" cy="36" r="2.2" fill="#F9B5C6" opacity="0.8"/>
        <circle cx="36" cy="36" r="2.2" fill="#F9B5C6" opacity="0.8"/>`,
      bacillus: `
        <path d="M12 24 Q5 19 8 13 M12 32 Q4 35 7 42 M48 24 Q55 18 52 12 M48 34 Q56 38 51 44" fill="none" stroke="#1E9E7F" stroke-width="2" stroke-linecap="round"/>
        <rect x="12" y="16" width="36" height="28" rx="14" fill="#6EE3C4" stroke="#18876B" stroke-width="2.2"/>
        ${face(30, 29, 1.2)}
        <circle cx="22" cy="33" r="2.5" fill="#F9B5C6" opacity="0.85"/>
        <circle cx="38" cy="33" r="2.5" fill="#F9B5C6" opacity="0.85"/>`,
      spirochete: `
        <path d="M10 38 C14 14 22 14 26 30 C30 46 38 46 42 26 C45 14 50 18 52 24" fill="none" stroke="#F28BA8" stroke-width="9" stroke-linecap="round"/>
        <path d="M10 38 C14 14 22 14 26 30 C30 46 38 46 42 26 C45 14 50 18 52 24" fill="none" stroke="#D93B4E" stroke-width="2" stroke-linecap="round"/>
        <circle cx="23" cy="25" r="2" fill="#34221D"/><circle cx="30" cy="28" r="2" fill="#34221D"/>`,
      vibrio: `
        <path d="M42 22 Q54 14 50 7" fill="none" stroke="#2279B8" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M15 39 C13 24 27 14 42 20 C48 23 45 33 37 33 C29 33 27 42 21 44 C17 45 15 42 15 39 Z" fill="#7AC8F8" stroke="#2279B8" stroke-width="2.2"/>
        ${face(30, 26, 0.95)}`,
      virus: `
        <g stroke="#D93B4E" stroke-width="2.4" stroke-linecap="round">
          <line x1="30" y1="6" x2="30" y2="14"/><line x1="30" y1="46" x2="30" y2="54"/>
          <line x1="6" y1="30" x2="14" y2="30"/><line x1="46" y1="30" x2="54" y2="30"/>
          <line x1="13" y1="13" x2="19" y2="19"/><line x1="41" y1="41" x2="47" y2="47"/>
          <line x1="47" y1="13" x2="41" y2="19"/><line x1="19" y1="41" x2="13" y2="47"/>
        </g>
        <circle cx="30" cy="6" r="3" fill="#F5C344"/><circle cx="30" cy="54" r="3" fill="#F5C344"/>
        <circle cx="6" cy="30" r="3" fill="#F5C344"/><circle cx="54" cy="30" r="3" fill="#F5C344"/>
        <circle cx="13" cy="13" r="2.8" fill="#F28BA8"/><circle cx="47" cy="47" r="2.8" fill="#F28BA8"/>
        <circle cx="47" cy="13" r="2.8" fill="#F28BA8"/><circle cx="13" cy="47" r="2.8" fill="#F28BA8"/>
        <circle cx="30" cy="30" r="16" fill="#FF8FA3" stroke="#C83248" stroke-width="2.2"/>
        ${face(30, 29, 1.15)}`,
      yeast: `
        <ellipse cx="26" cy="34" rx="16" ry="18" fill="#FFE082" stroke="#CC8F16" stroke-width="2.2"/>
        <circle cx="42" cy="18" r="9" fill="#FFEBAA" stroke="#CC8F16" stroke-width="2"/>
        ${face(26, 33, 1.1)}
        <circle cx="42" cy="18" r="1.4" fill="#34221D"/>`,
      mold: `
        <path d="M30 53 L30 28" stroke="#18876B" stroke-width="4" stroke-linecap="round"/>
        <circle cx="30" cy="24" r="11" fill="#8AE6CD" stroke="#18876B" stroke-width="2"/>
        <circle cx="17" cy="15" r="4" fill="#F5C344" stroke="#B5800E" stroke-width="1.3"/>
        <circle cx="24" cy="9" r="4" fill="#F28BA8" stroke="#C83248" stroke-width="1.3"/>
        <circle cx="36" cy="9" r="4" fill="#F5C344" stroke="#B5800E" stroke-width="1.3"/>
        <circle cx="43" cy="15" r="4" fill="#F28BA8" stroke="#C83248" stroke-width="1.3"/>
        ${face(30, 24, 0.9)}`,
      cell: `
        <circle cx="30" cy="30" r="21" fill="#DDF3FF" stroke="#3498DB" stroke-width="2.2"/>
        <circle cx="30" cy="30" r="11" fill="#9BD7FA" stroke="#2279B8" stroke-width="1.8"/>
        ${face(30, 29, 0.95)}`
    };

    return `<svg width="${size}" height="${size}" viewBox="0 0 60 60" class="microbe-svg" aria-hidden="true">${svgs[kind] || svgs.coccus}</svg>`;
  }

  return { goat, microbe };
})();
