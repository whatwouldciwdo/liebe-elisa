// Daily A-Z List Canvas 2D Renderer
// Centered pill-button & gentle-arch layout for /daily selection

export const DAILY_LETTERS = [
  '031',
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
  'G',
  'H',
  'I',
  'J',
  'K',
  'L',
  'M',
  'N',
  'O',
  'PQR',
  'S',
  'T',
  'U',
  'V',
  'W',
  'XYZ',
];

// =========================================================================
// CUSTOMIZABLE DAILY PAGE CONFIGURATION (Ganti Teks /daily di Sini)
// =========================================================================
export interface DailyConfig {
  headerTitle: string;    // Judul Header: 'A-Z List' (ornamen ∘ + ✦ digambar otomatis)
  subtitleLine1: string;  // Baris 1 subtitle
  subtitleLine2: string;  // Baris 2 subtitle
  homeText?: string;      // Tombol navigasi: '← BACK'
  topLabel?: string;      // Label tengah top bar: '♪  MUSIC PLAYER'
  buttonPrefix?: string;  // Awalan tombol: 'PLAY LIST'
}

export const DEFAULT_DAILY_CONFIG: DailyConfig = {
  headerTitle: 'A-Z List',
  subtitleLine1: 'An A-Z collection of all the little reasons',
  subtitleLine2: 'why I fall in love with you every single day',
  homeText: '← BACK',
  topLabel: '♪  MUSIC PLAYER',
  buttonPrefix: 'PLAY LIST',
};

export interface DailyHitAreas {
  logo: { x: number; y: number; w: number; h: number };
  home: { x: number; y: number; w: number; h: number };
  prev: { x: number; y: number; w: number; h: number };
  next: { x: number; y: number; w: number; h: number };
  button: { x: number; y: number; w: number; h: number };
  letters: { index: number; x: number; y: number; w: number; h: number }[];
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number
) {
  ctx.beginPath();
  ctx.moveTo(x, y - ry);
  ctx.quadraticCurveTo(x + rx * 0.14, y - ry * 0.14, x + rx, y);
  ctx.quadraticCurveTo(x + rx * 0.14, y + ry * 0.14, x, y + ry);
  ctx.quadraticCurveTo(x - rx * 0.14, y + ry * 0.14, x - rx, y);
  ctx.quadraticCurveTo(x - rx * 0.14, y - ry * 0.14, x, y - ry);
  ctx.closePath();
  ctx.fill();
}

function drawTitleOrnaments(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  y: number,
  halfTitleW: number,
  s: number
) {
  ctx.save();
  ctx.fillStyle = '#FF7FEC';
  ctx.strokeStyle = '#FF7FEC';

  const drawSide = (dir: -1 | 1) => {
    // 1. Filled 4-point star ✦ (innermost)
    const starX = centerX + dir * (halfTitleW + 22 * s);
    drawFourPointStar(ctx, starX, y, 8.5 * s, 11.5 * s);

    // 2. Small thin + (middle)
    const plusX = centerX + dir * (halfTitleW + 42 * s);
    const py = y + 3 * s;
    const arm = 4.2 * s;
    const thick = Math.max(1.2, 1.5 * s);
    ctx.fillRect(plusX - thick / 2, py - arm, thick, arm * 2);
    ctx.fillRect(plusX - arm, py - thick / 2, arm * 2, thick);

    // 3. Small hollow circle ∘ (outermost)
    const circX = centerX + dir * (halfTitleW + 59 * s);
    ctx.lineWidth = Math.max(1.2, 1.5 * s);
    ctx.beginPath();
    ctx.arc(circX, y + 1 * s, 4.2 * s, 0, Math.PI * 2);
    ctx.stroke();
  };

  drawSide(-1);
  drawSide(1);
  ctx.restore();
}

function drawPillRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

function drawTriangleArrow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  dir: -1 | 1
) {
  ctx.beginPath();
  if (dir === -1) {
    ctx.moveTo(cx - size * 0.55, cy);
    ctx.lineTo(cx + size * 0.45, cy - size * 0.55);
    ctx.lineTo(cx + size * 0.45, cy + size * 0.55);
  } else {
    ctx.moveTo(cx + size * 0.55, cy);
    ctx.lineTo(cx - size * 0.45, cy - size * 0.55);
    ctx.lineTo(cx - size * 0.45, cy + size * 0.55);
  }
  ctx.closePath();
  ctx.fill();
}

function drawSeparatorCross(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  split: boolean
) {
  const thick = Math.max(1.2, size * 0.16);
  const arm = size * 0.55;
  if (split) {
    const gap = size * 0.17;
    ctx.fillRect(x - thick / 2, y - arm, thick, arm - gap);
    ctx.fillRect(x - thick / 2, y + gap, thick, arm - gap);
    ctx.fillRect(x - arm, y - thick / 2, arm - gap, thick);
    ctx.fillRect(x + gap, y - thick / 2, arm - gap, thick);
  } else {
    ctx.fillRect(x - thick / 2, y - arm, thick, arm * 2);
    ctx.fillRect(x - arm, y - thick / 2, arm * 2, thick);
  }
}

export class DailyRenderer {
  public canvas: HTMLCanvasElement;
  public ctx: CanvasRenderingContext2D;
  public logoImage: HTMLImageElement | null = null;
  public logoLoadError = false;

  public letters = DAILY_LETTERS;
  public currentIndex = 0; // Starts on '031'
  public currentSpin = 0; // In units of items (0 = '031' at center)
  public targetSpin = 0;

  // Customizable Page Text Configuration
  public config: DailyConfig = DEFAULT_DAILY_CONFIG;

  // Drag interaction state
  public isDragging = false;
  public dragStartX = 0;
  public dragStartSpin = 0;
  public dragLastX = 0;
  public dragVelocity = 0;

  public hoveredElement: string | null = null;
  /** Space reserved at the bottom for the global mini player (px). */
  public bottomInset = 0;
  public hitAreas: DailyHitAreas = {
    logo: { x: 0, y: 0, w: 0, h: 0 },
    home: { x: 0, y: 0, w: 0, h: 0 },
    prev: { x: 0, y: 0, w: 0, h: 0 },
    next: { x: 0, y: 0, w: 0, h: 0 },
    button: { x: 0, y: 0, w: 0, h: 0 },
    letters: [],
  };

  // Sound callback
  public onPlaySound?: (type: 'hover' | 'click') => void;
  private lastSelectedLetter: string = '031';
  private isAutoScrolling = false;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d')!;

    if (typeof window !== 'undefined') {
      const imgLogo = new Image();
      imgLogo.src = '/logo-pack.png?v=031';
      imgLogo.onload = () => {
        this.logoImage = imgLogo;
      };
      imgLogo.onerror = () => {
        this.logoLoadError = true;
      };
    }
  }

  public get currentSelectedLetter(): string {
    const n = this.letters.length;
    const idx = ((Math.round(this.currentSpin) % n) + n) % n;
    return this.letters[idx];
  }

  public next() {
    this.isAutoScrolling = false;
    this.targetSpin += 1;
    this.onPlaySound?.('click');
  }

  public prev() {
    this.isAutoScrolling = false;
    this.targetSpin -= 1;
    this.onPlaySound?.('click');
  }

  public jumpToIndex(index: number, silent = false) {
    const n = this.letters.length;
    const curMod = ((Math.round(this.targetSpin) % n) + n) % n;
    let diff = index - curMod;
    if (diff > n / 2) diff -= n;
    if (diff < -n / 2) diff += n;
    this.isAutoScrolling = silent;
    this.targetSpin += diff;
    if (!silent) {
      this.onPlaySound?.('click');
    }
  }

  public startDrag(clientX: number) {
    this.isAutoScrolling = false;
    this.isDragging = true;
    this.dragStartX = clientX;
    this.dragLastX = clientX;
    this.dragStartSpin = this.targetSpin;
    this.dragVelocity = 0;
  }

  public dragMove(clientX: number, width: number) {
    if (!this.isDragging) return;
    const deltaX = clientX - this.dragStartX;
    const itemPixelSpan = width < 768 ? Math.min(width * 0.34, 138) : Math.min(width * 0.16, 195);
    this.targetSpin = this.dragStartSpin - deltaX / itemPixelSpan;

    this.dragVelocity = clientX - this.dragLastX;
    this.dragLastX = clientX;
  }

  public endDrag(width: number) {
    if (!this.isDragging) return;
    this.isDragging = false;
    // Apply inertia and snap to nearest integer index
    const itemPixelSpan = width < 768 ? Math.min(width * 0.34, 138) : Math.min(width * 0.16, 195);
    const inertia = (-this.dragVelocity / itemPixelSpan) * 2.5;
    this.targetSpin = Math.round(this.targetSpin + inertia);
  }

  public resize(width: number, height: number, dpr = 1) {
    if (!width || !height || width <= 0 || height <= 0) return;
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.ctx.resetTransform();
    this.ctx.scale(dpr, dpr);
  }

  public render(width: number, height: number, time = 0) {
    if (!width || !height || width <= 0 || height <= 0) return;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, width, height);

    const isMobile = width < 768;
    const centerX = width / 2;
    const margin = isMobile ? 16 : 32;

    if (isNaN(this.currentSpin)) this.currentSpin = 0;
    if (isNaN(this.targetSpin)) this.targetSpin = 0;

    // Smooth lerp towards targetSpin (gentler glide during initial auto-scroll back to last playlist)
    const lerpFactor = this.isAutoScrolling ? 0.045 : 0.12;
    this.currentSpin += (this.targetSpin - this.currentSpin) * lerpFactor;
    if (this.isAutoScrolling && Math.abs(this.targetSpin - this.currentSpin) < 0.04) {
      this.isAutoScrolling = false;
    }
    const activeLetter = this.currentSelectedLetter;
    if (activeLetter !== this.lastSelectedLetter) {
      this.lastSelectedLetter = activeLetter;
      if (!this.isAutoScrolling) {
        this.onPlaySound?.('hover');
      }
    }

    this.hitAreas.letters = [];

    // ==========================================================
    // 1. TOP HEADER BAR (#031 Logo + ♪ MUSIC PLAYER + ← BACK)
    // ==========================================================
    const logoY = isMobile ? 16 : 22;
    const logoW = isMobile ? 84 : 104;
    const logoH = isMobile ? 29 : 36;

    this.hitAreas.logo = { x: margin, y: logoY, w: logoW, h: logoH };

    if (this.logoImage && this.logoImage.complete) {
      const frameIndex = Math.floor((time * 18) % 42);
      const col = frameIndex % 4;
      const row = Math.floor(frameIndex / 4);
      const frameWidth = 512;
      const frameHeight = 2058 / 11;

      ctx.save();
      if (this.hoveredElement === 'logo') {
        ctx.shadowColor = '#00f5d4';
        ctx.shadowBlur = 12;
      }
      ctx.drawImage(
        this.logoImage,
        col * frameWidth,
        row * frameHeight,
        frameWidth,
        frameHeight,
        margin,
        logoY,
        logoW,
        logoH
      );
      ctx.restore();
    } else if (this.logoLoadError) {
      ctx.save();
      ctx.fillStyle = '#FF7FEC';
      ctx.font = `bold ${isMobile ? 18 : 20}px monospace`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('#031', margin, logoY + logoH / 2);
      ctx.restore();
    }

    // Center Top Label: ♪ MUSIC PLAYER
    const topLabel = this.config.topLabel || '♪  MUSIC PLAYER';
    ctx.save();
    ctx.font = `bold ${isMobile ? 11.5 : 13.5}px "Merchant Copy", "Courier New", monospace`;
    ctx.letterSpacing = '2px';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(topLabel, centerX, logoY + logoH / 2);
    ctx.restore();

    // Back button right beneath logo on the left: ← BACK
    const homeText = this.config.homeText || '← BACK';
    const homeX = margin;
    const homeY = logoY + logoH + (isMobile ? 22 : 24);
    ctx.save();
    ctx.font = `bold ${isMobile ? 12.5 : 14}px "Merchant Copy", "Courier New", monospace`;
    ctx.letterSpacing = '1.5px';
    const homeW = ctx.measureText(homeText).width;
    this.hitAreas.home = {
      x: homeX - 8,
      y: homeY - 16,
      w: homeW + 16,
      h: 32,
    };
    ctx.fillStyle = this.hoveredElement === 'home' ? '#FFFFFF' : '#FF7FEC';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(homeText, homeX, homeY);
    ctx.restore();

    // ==========================================================
    // 2. COMPUTE VERTICALLY CENTERED SELECTION STACK (WEB + MOBILE)
    // ==========================================================
    const topSafe = homeY + 24;
    const bottomSafe = height - (isMobile ? 24 : 32) - this.bottomInset;
    const availH = Math.max(300, bottomSafe - topSafe);

    const hasSub1 = Boolean(this.config.subtitleLine1?.trim());
    const hasSub2 = Boolean(this.config.subtitleLine2?.trim());
    const subLines = (hasSub1 ? 1 : 0) + (hasSub2 ? 1 : 0);

    // Responsive sizing for the centered stack
    const titleFontSize = isMobile
      ? Math.min(width * 0.105, 42)
      : Math.min(width * 0.048, 62);
    const subFontSize = isMobile
      ? Math.min(width * 0.041, 16.5)
      : Math.min(width * 0.017, 21);

    const subGap1 = titleFontSize * 0.66;
    const subLineStep = subFontSize * 1.28;
    const headerBlockH =
      titleFontSize * 0.5 +
      (subLines > 0 ? subGap1 + (subLines - 1) * subLineStep + subFontSize * 0.5 : titleFontSize * 0.5);

    const compact = availH < 480;
    const gapHeaderToLine = compact ? 18 : isMobile ? 28 : 34;
    const lineLen = compact ? 22 : isMobile ? 30 : 38;
    const lineGap = compact ? 28 : isMobile ? 36 : 46;
    const gapLineToBtn = compact ? 22 : isMobile ? 34 : 42;
    const btnH = isMobile ? 48 : 54;

    const totalStackH =
      titleFontSize * 0.5 +
      headerBlockH +
      gapHeaderToLine +
      lineLen +
      lineGap +
      lineGap +
      lineLen +
      gapLineToBtn +
      btnH;

    // Optical vertical center (46% between topSafe and bottomSafe)
    const stackTop = Math.max(topSafe, Math.round(topSafe + (availH - totalStackH) * 0.46));
    const titleY = stackTop + titleFontSize * 0.5;
    const headerBottomY = titleY + headerBlockH;
    const topLineStartY = headerBottomY + gapHeaderToLine;
    const topLineEndY = topLineStartY + lineLen;
    const apexY = topLineEndY + lineGap;
    const botLineStartY = apexY + lineGap;
    const botLineEndY = botLineStartY + lineLen;
    const btnY = Math.min(botLineEndY + gapLineToBtn, bottomSafe - btnH);

    // ==========================================================
    // 3. HEADER TITLE + ORNAMENTS (∘ + ✦  A-Z List  ✦ + ∘) + SUBTITLE
    // ==========================================================
    const rawTitle = (this.config.headerTitle || 'A-Z List')
      .replace(/[∘₊✦✧+]/g, '')
      .trim() || 'A-Z List';

    ctx.save();
    ctx.font = `400 ${titleFontSize}px "Instrument Serif", Georgia, serif`;
    ctx.letterSpacing = '0px';
    ctx.fillStyle = '#FF7FEC';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rawTitle, centerX, titleY);

    const halfTitleW = ctx.measureText(rawTitle).width / 2;
    const ornScale = Math.min(isMobile ? 0.92 : 1.15, Math.max(0.65, (width / 2 - halfTitleW - 14) / 68));
    drawTitleOrnaments(ctx, centerX, titleY, halfTitleW, ornScale);
    ctx.restore();

    if (subLines > 0) {
      ctx.save();
      ctx.font = `400 ${subFontSize}px "Instrument Serif", Georgia, serif`;
      ctx.letterSpacing = '0px';
      ctx.fillStyle = 'rgba(255, 127, 236, 0.85)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (hasSub1) {
        ctx.fillText(this.config.subtitleLine1, centerX, titleY + subGap1);
      }
      if (hasSub2) {
        ctx.fillText(
          this.config.subtitleLine2,
          centerX,
          titleY + subGap1 + (hasSub1 ? subLineStep : 0)
        );
      }
      ctx.restore();
    }

    // ==========================================================
    // 4. TOP & BOTTOM VERTICAL POINTER LINES (Neon Pink |)
    // ==========================================================
    ctx.save();
    ctx.strokeStyle = '#FF7FEC';
    ctx.lineWidth = 1.4;

    ctx.beginPath();
    ctx.moveTo(centerX, topLineStartY);
    ctx.lineTo(centerX, topLineEndY);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(centerX, botLineStartY);
    ctx.lineTo(centerX, botLineEndY);
    ctx.stroke();
    ctx.restore();

    // ==========================================================
    // 5. GENTLE-ARCH A-Z SELECTION WHEEL (Centered at apexY)
    // ==========================================================
    // Subtle graceful horizontal arch
    const archHeight = isMobile ? 24 : 34;
    const itemSpacing = isMobile
      ? Math.min(width * 0.34, 138)
      : Math.min(width * 0.16, 195);

    const n = this.letters.length;
    const totalSlots = n * 2; // letters & alternating + / ⊹ separators
    const slotStep = itemSpacing / 2;
    const totalSpan = totalSlots * slotStep;

    // Draw all visible items along the gentle arc
    for (let slot = 0; slot < totalSlots; slot++) {
      const isLetter = slot % 2 === 0;
      const letterIndex = slot / 2;

      const slotOffset = slot * slotStep - this.currentSpin * itemSpacing;
      const relX =
        ((((slotOffset + totalSpan / 2) % totalSpan) + totalSpan) % totalSpan) -
        totalSpan / 2;

      const screenX = centerX + relX;
      if (screenX < -100 || screenX > width + 100) continue;

      // Gentle cosine/sine arch centered cleanly at centerX
      const normDist = Math.abs(relX) / (width * 0.55);
      const archY = apexY + Math.min(1.2, normDist * normDist) * archHeight;

      // Subtle proportional tilt along the gentle arc
      const rot = Math.max(-0.24, Math.min(0.24, (relX / (width * 0.55)) * 0.22));

      ctx.save();
      ctx.translate(screenX, archY);
      ctx.rotate(rot);

      if (isLetter) {
        const letterName = this.letters[letterIndex];
        const isCenter = Math.abs(relX) < slotStep * 0.72;
        const isHovered = this.hoveredElement === `letter_${letterIndex}`;
        const isFocused = isCenter || isHovered;

        const letterFontSize = isCenter
          ? (isMobile ? 42 : 56)
          : (isMobile ? 28 : 36);

        ctx.font = `400 ${letterFontSize}px "Instrument Serif", Georgia, serif`;
        ctx.letterSpacing = '0px';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        if (isFocused) {
          ctx.fillStyle = '#FFFFFF';
          ctx.shadowColor = 'rgba(255, 255, 255, 0.55)';
          ctx.shadowBlur = isCenter ? 6 : 4;
        } else {
          const fade = Math.max(0.18, 0.52 - normDist * 0.32);
          ctx.fillStyle = `rgba(255, 127, 236, ${fade.toFixed(2)})`;
          ctx.shadowBlur = 0;
        }

        ctx.fillText(letterName, 0, 0);

        this.hitAreas.letters.push({
          index: letterIndex,
          x: screenX - 34,
          y: archY - 30,
          w: 68,
          h: 60,
        });
      } else {
        // Alternating crisp + and ⊹ separators (bright white near center, soft pink further out)
        const nearCenter = Math.abs(relX) < itemSpacing * 0.85;
        const sepFade = nearCenter ? 0.92 : Math.max(0.2, 0.5 - normDist * 0.28);
        ctx.fillStyle = nearCenter
          ? `rgba(255, 255, 255, ${sepFade})`
          : `rgba(255, 127, 236, ${sepFade.toFixed(2)})`;
        const isSplit = relX > 0;
        drawSeparatorCross(ctx, 0, 0, isMobile ? 12 : 14, isSplit);
      }

      ctx.restore();
    }

    // ==========================================================
    // 6. SIDE PREV / NEXT PINK TRIANGLE ARROWS (On top of side items!)
    // ==========================================================
    const arrowY = apexY + (isMobile ? 4 : 6);
    const arrowMargin = isMobile ? 28 : Math.max(68, Math.round(width * 0.09));
    const arrowSize = isMobile ? 20 : 24;

    // ◄ Left Arrow
    this.hitAreas.prev = {
      x: arrowMargin - 24,
      y: arrowY - 26,
      w: 48,
      h: 52,
    };
    ctx.save();
    ctx.fillStyle = this.hoveredElement === 'prev' ? '#FFFFFF' : '#FF7FEC';
    drawTriangleArrow(ctx, arrowMargin, arrowY, arrowSize, -1);
    ctx.restore();

    // ► Right Arrow
    this.hitAreas.next = {
      x: width - arrowMargin - 24,
      y: arrowY - 26,
      w: 48,
      h: 52,
    };
    ctx.save();
    ctx.fillStyle = this.hoveredElement === 'next' ? '#FFFFFF' : '#FF7FEC';
    drawTriangleArrow(ctx, width - arrowMargin, arrowY, arrowSize, 1);
    ctx.restore();

    // ==========================================================
    // 7. PILL-SHAPED ACTION BUTTON: ( PLAY LIST '031' )
    // ==========================================================
    const prefix = this.config.buttonPrefix || 'PLAY LIST';
    const buttonText = `${prefix} ‘${activeLetter}’`;

    ctx.save();
    ctx.font = `bold ${isMobile ? 14 : 16}px "Merchant Copy", "Courier New", monospace`;
    ctx.letterSpacing = '1.5px';
    const btnTextW = ctx.measureText(buttonText).width;

    const btnPadX = isMobile ? 32 : 44;
    const btnW = Math.min(width - 40, Math.max(isMobile ? 196 : 236, btnTextW + btnPadX * 2));
    const btnX = centerX - btnW / 2;

    this.hitAreas.button = {
      x: btnX,
      y: btnY,
      w: btnW,
      h: btnH,
    };

    const isBtnHovered = this.hoveredElement === 'button';

    drawPillRect(ctx, btnX, btnY, btnW, btnH, btnH / 2);
    ctx.fillStyle = isBtnHovered ? '#FF7FEC' : '#000000';
    ctx.fill();

    ctx.strokeStyle = '#FF7FEC';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = isBtnHovered ? '#000000' : '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(buttonText, centerX, btnY + btnH / 2);
    ctx.restore();
  }

  public checkHit(mouseX: number, mouseY: number): string | null {
    // 1. Logo (returns to Home)
    const l0 = this.hitAreas.logo;
    if (mouseX >= l0.x && mouseX <= l0.x + l0.w && mouseY >= l0.y && mouseY <= l0.y + l0.h) {
      return 'logo';
    }

    // 2. Back button
    const h = this.hitAreas.home;
    if (mouseX >= h.x && mouseX <= h.x + h.w && mouseY >= h.y && mouseY <= h.y + h.h) {
      return 'home';
    }

    // 3. Prev arrow
    const p = this.hitAreas.prev;
    if (mouseX >= p.x && mouseX <= p.x + p.w && mouseY >= p.y && mouseY <= p.y + p.h) {
      return 'prev';
    }

    // 4. Next arrow
    const n = this.hitAreas.next;
    if (mouseX >= n.x && mouseX <= n.x + n.w && mouseY >= n.y && mouseY <= n.y + n.h) {
      return 'next';
    }

    // 5. Action Button
    const b = this.hitAreas.button;
    if (mouseX >= b.x && mouseX <= b.x + b.w && mouseY >= b.y && mouseY <= b.y + b.h) {
      return 'button';
    }

    // 6. Direct letter clicks
    for (const l of this.hitAreas.letters) {
      if (mouseX >= l.x && mouseX <= l.x + l.w && mouseY >= l.y && mouseY <= l.y + l.h) {
        return `letter_${l.index}`;
      }
    }

    return null;
  }
}
