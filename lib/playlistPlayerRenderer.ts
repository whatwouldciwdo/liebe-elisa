// Ausify Playlist Detail & Disc Player Canvas 2D Renderer
// Pixel-perfect 1:1 clone matching the official Ausify production player

export interface TrackData {
  id: string;
  name: string;
  artistId?: string;
  album?: string;
  year?: string;
  duration: number;
  artworkUrl?: string;
  artist: {
    id?: string;
    name: string;
  };
  links?: any[];
  audioUrl?: string;
  lyrics?: string;
}

export interface PlaylistData {
  id: string;
  name: string;
  type: string;
  tracks: TrackData[];
}

export interface PlayerHitAreas {
  logo: { x: number; y: number; w: number; h: number };
  backBtn: { x: number; y: number; w: number; h: number };
  whatIsAusify: { x: number; y: number; w: number; h: number };
  heartBox: { x: number; y: number; w: number; h: number };
  playBox: { x: number; y: number; w: number; h: number };
  nextBox: { x: number; y: number; w: number; h: number };
  lyricsBox?: { x: number; y: number; w: number; h: number };
  goToDashboard?: { x: number; y: number; w: number; h: number };
  howToDefy: { x: number; y: number; w: number; h: number };
  dailySelector: { x: number; y: number; w: number; h: number };
  repeatBox: { x: number; y: number; w: number; h: number };
  myLikesCard: { x: number; y: number; w: number; h: number };
  discs: { index: number; x: number; y: number; radius: number }[];
  streaming: { service: string; x: number; y: number; w: number; h: number }[];
}

export const STREAMING_SERVICES = [
  { id: 'amazon-music', name: 'Amazon', icon: '/gl/images/player/trackinfo/amazon-music.png', url: 'https://music.amazon.com.au/search/' },
  { id: 'apple-music', name: 'Apple Music', icon: '/gl/images/player/trackinfo/apple-music.png', url: 'https://music.apple.com/au/search?term=' },
  { id: 'qobuz', name: 'Qobuz', icon: '/gl/images/player/trackinfo/qobuz.png', url: 'https://www.qobuz.com/au-en/search/tracks/' },
  { id: 'spotify', name: 'Spotify', icon: '/gl/images/player/trackinfo/spotify.png', url: 'https://open.spotify.com/search/' },
  { id: 'tidal', name: 'Tidal', icon: '/gl/images/player/trackinfo/tidal.png', url: 'https://tidal.com/search?q=' },
  { id: 'youtube-music', name: 'YouTube Music', icon: '/gl/images/player/trackinfo/youtube-music.png', url: 'https://music.youtube.com/search?q=' },
];

export const DAILY_LETTER_MAP: Record<string, number> = {
  'A': 1, 'B': 2, 'C': 3, 'D': 4, 'E': 5, 'F': 6, 'G': 7, 'H': 8,
  'I': 9, 'J': 10, 'K': 11, 'L': 12, 'M': 13, 'N': 14, 'O': 15,
  'PQR': 16, 'S': 17, 'T': 18, 'U': 19, 'V': 20, 'W': 21, 'XYZ': 22, '123': 23,
};

export interface PlayerLayout {
  isMobile: boolean;
  margin: number;
  centerX: number;
  logoY: number;
  logoW: number;
  logoH: number;
  backY: number;
  stackTop: number;
  infoBlockH: number;
  showStreamIcons: boolean;
  cdRadius: number;
  cdDiameter: number;
  cdGap: number;
  cdSpacing: number;
  cdCenterY: number;
  boxW: number;
  boxH: number;
  controlsY: number;
  bottomBoxH: number;
  bottomRowY: number;
}

export const CRISP_MONO_FONT =
  'ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';

export function computePlayerLayout(width: number, height: number): PlayerLayout {
  const isMobile = width < 768;
  const isVeryShort = height < 520;
  const margin = isMobile ? 16 : 28;
  const centerX = Math.round(width / 2);

  const logoY = isMobile ? 14 : 18;
  const logoW = isMobile ? 84 : 104;
  const logoH = isMobile ? 29 : 36;
  const backY = logoY + logoH + (isMobile ? 22 : 26);

  const bottomBoxH = isMobile ? 46 : 44;
  const bottomRowY = height - bottomBoxH;
  const boxW = isMobile ? 64 : 72;
  const boxH = isMobile ? 48 : 54; // Exact 4:3 aspect ratio matching control button PNGs

  const topSafe = backY + (isMobile ? 22 : 24);
  const bottomSafe = bottomRowY - (isMobile ? 22 : 28);
  const availH = Math.max(260, bottomSafe - topSafe);

  let cdRadius = isMobile
    ? Math.min(Math.round(width * 0.255), 92)
    : Math.min(Math.round(width * 0.088), Math.round(height * 0.142), 116);

  const showStreamIcons = height >= 470;
  const infoBlockH = isMobile
    ? showStreamIcons ? 76 : 42
    : showStreamIcons ? 86 : 49;

  const streamToCd = isMobile
    ? (isVeryShort ? 20 : 32)
    : Math.round(Math.min(64, Math.max(36, height * 0.062)));
  const cdToControls = isMobile
    ? (isVeryShort ? 22 : 34)
    : Math.round(Math.min(54, Math.max(36, height * 0.052)));

  const maxRadiusH = Math.floor((availH - infoBlockH - streamToCd - cdToControls - boxH - 8) / 2);
  if (maxRadiusH > 0 && maxRadiusH < cdRadius) {
    cdRadius = Math.max(isMobile ? 44 : 62, maxRadiusH);
  }

  const cdDiameter = cdRadius * 2;
  const cdGap = isMobile ? 22 : 30;
  const cdSpacing = cdDiameter + cdGap;

  const totalStackH = infoBlockH + streamToCd + cdDiameter + cdToControls + boxH;
  const stackTop = Math.max(topSafe, Math.round(topSafe + (availH - totalStackH) * 0.44));
  const cdCenterY = Math.round(stackTop + infoBlockH + streamToCd + cdRadius);
  const controlsY = Math.round(Math.min(cdCenterY + cdRadius + cdToControls, bottomSafe - boxH));

  return {
    isMobile,
    margin,
    centerX,
    logoY,
    logoW,
    logoH,
    backY,
    stackTop,
    infoBlockH,
    showStreamIcons,
    cdRadius,
    cdDiameter,
    cdGap,
    cdSpacing,
    cdCenterY,
    boxW,
    boxH,
    controlsY,
    bottomBoxH,
    bottomRowY,
  };
}

export class PlaylistPlayerRenderer {
  public canvas: HTMLCanvasElement;
  public ctx: CanvasRenderingContext2D;
  public hudCanvas: HTMLCanvasElement;
  public hudCtx: CanvasRenderingContext2D;

  public playlist: PlaylistData | null = null;
  public currentTrackIndex = 0;
  public isPlaying = false;
  public isRepeat = false;
  public likedTracks = new Set<string>();

  // Smooth carousel animation
  public currentTrackPos = 0;
  public targetTrackPos = 0;
  public discSpinAngle = 0;

  // Drag interaction
  public isDragging = false;
  public dragStartX = 0;
  public dragStartPos = 0;
  public dragVelocity = 0;
  public dragLastX = 0;

  // Assets
  public logoImage: HTMLImageElement | null = null;
  public logoLoadError = false;
  public streamingImages: Map<string, HTMLImageElement> = new Map();
  public controlImages: Map<string, HTMLImageElement> = new Map();
  public artworkCache: Map<string, HTMLImageElement> = new Map();

  // Blurred ambient album-cover backdrop cache with smooth crossfade
  private ambientCanvas: HTMLCanvasElement | null = null;
  private ambientCtx: CanvasRenderingContext2D | null = null;
  private prevAmbientCanvas: HTMLCanvasElement | null = null;
  private prevAmbientCtx: CanvasRenderingContext2D | null = null;
  private ambientWork1: HTMLCanvasElement | null = null;
  private ambientWork2: HTMLCanvasElement | null = null;
  private activeAmbientKey = '';
  private ambientFade = 1;
  private lastHeight = 800;

  public hoveredElement: string | null = null;
  public hitAreas: PlayerHitAreas = {
    logo: { x: 0, y: 0, w: 0, h: 0 },
    backBtn: { x: 0, y: 0, w: 0, h: 0 },
    whatIsAusify: { x: 0, y: 0, w: 0, h: 0 },
    heartBox: { x: 0, y: 0, w: 0, h: 0 },
    playBox: { x: 0, y: 0, w: 0, h: 0 },
    nextBox: { x: 0, y: 0, w: 0, h: 0 },
    lyricsBox: { x: 0, y: 0, w: 0, h: 0 },
    goToDashboard: { x: 0, y: 0, w: 0, h: 0 },
    howToDefy: { x: 0, y: 0, w: 0, h: 0 },
    dailySelector: { x: 0, y: 0, w: 0, h: 0 },
    repeatBox: { x: 0, y: 0, w: 0, h: 0 },
    myLikesCard: { x: 0, y: 0, w: 0, h: 0 },
    discs: [],
    streaming: [],
  };

  public onPlaySound?: (type: 'hover' | 'click' | 'chime') => void;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d')!;
    this.hudCanvas = document.createElement('canvas');
    this.hudCtx = this.hudCanvas.getContext('2d')!;

    // Offscreen canvases for silky blurred ambient album-cover backdrop
    this.ambientCanvas = document.createElement('canvas');
    this.ambientCanvas.width = 320;
    this.ambientCanvas.height = 180;
    this.ambientCtx = this.ambientCanvas.getContext('2d');

    this.prevAmbientCanvas = document.createElement('canvas');
    this.prevAmbientCanvas.width = 320;
    this.prevAmbientCanvas.height = 180;
    this.prevAmbientCtx = this.prevAmbientCanvas.getContext('2d');

    this.ambientWork1 = document.createElement('canvas');
    this.ambientWork1.width = 20;
    this.ambientWork1.height = 20;

    this.ambientWork2 = document.createElement('canvas');
    this.ambientWork2.width = 64;
    this.ambientWork2.height = 64;

    this.rebuildAmbientBackdrop(undefined);

    if (typeof window !== 'undefined') {
      // 1. Logo (#031)
      const imgLogo = new Image();
      imgLogo.src = '/logo-pack.png?v=031';
      imgLogo.onload = () => { this.logoImage = imgLogo; };
      imgLogo.onerror = () => { this.logoLoadError = true; };

      // 2. Streaming icons
      STREAMING_SERVICES.forEach((svc) => {
        const img = new Image();
        img.src = svc.icon;
        img.onload = () => { this.streamingImages.set(svc.id, img); };
      });

      // 3. Controls (all states: normal, hover, active, plus track-heart, list)
      [
        'heart', 'heart-hover', 'heart-active',
        'pause', 'pause-hover', 'pause-active',
        'play', 'play-hover', 'play-active',
        'skip', 'skip-hover', 'skip-active',
        'track-heart',
        'list', 'list-hover',
      ].forEach((name) => {
        const img = new Image();
        img.src = `/gl/images/player/${name}.png`;
        img.onload = () => { this.controlImages.set(name, img); };
      });

      // 4. Preload Merchant Copy custom fonts into document.fonts
      if (typeof document !== 'undefined' && document.fonts) {
        document.fonts.load('32px "Merchant Copy Doublesize"');
        document.fonts.load('30px "Merchant Copy Doublesize"');
        document.fonts.load('28px "Merchant Copy Doublesize"');
        document.fonts.load('26px "Merchant Copy Doublesize"');
        document.fonts.load('24px "Merchant Copy Doublesize"');
        document.fonts.load('22px "Merchant Copy Doublesize"');
        document.fonts.load('20px "Merchant Copy Doublesize"');
        document.fonts.load('18px "Merchant Copy Doublesize"');
        document.fonts.load('16px "Merchant Copy Doublesize"');
        document.fonts.load('15px "Merchant Copy"');
        document.fonts.load('14px "Merchant Copy"');
        document.fonts.load('13px "Merchant Copy"');
        document.fonts.load('12px "Merchant Copy"');
        document.fonts.load('11px "Merchant Copy"');
        document.fonts.load('10px "Merchant Copy"');
      }
    }
  }

  public setPlaylist(data: PlaylistData, initialIndex = 0) {
    this.playlist = data;
    this.currentTrackIndex = Math.max(0, Math.min(initialIndex, data.tracks.length - 1));
    this.currentTrackPos = this.currentTrackIndex;
    this.targetTrackPos = this.currentTrackIndex;
    this.preloadArtworkAround(this.currentTrackIndex);
  }

  public preloadArtworkAround(index: number) {
    if (!this.playlist || typeof window === 'undefined') return;
    const tracks = this.playlist.tracks;
    const toPreload = [index - 3, index - 2, index - 1, index, index + 1, index + 2, index + 3];

    toPreload.forEach((i) => {
      if (i >= 0 && i < tracks.length) {
        const url = tracks[i]?.artworkUrl;
        if (url && !this.artworkCache.has(url)) {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.src = url;
          img.onload = () => { this.artworkCache.set(url, img); };
        }
      }
    });
  }

  public nextTrack() {
    if (!this.playlist) return;
    if (this.currentTrackIndex < this.playlist.tracks.length - 1) {
      this.currentTrackIndex++;
    } else {
      this.currentTrackIndex = 0; // loop back to first track
    }
    this.targetTrackPos = this.currentTrackIndex;
    this.preloadArtworkAround(this.currentTrackIndex);
    this.onPlaySound?.('click');
  }

  public prevTrack() {
    if (!this.playlist) return;
    if (this.currentTrackIndex > 0) {
      this.currentTrackIndex--;
    } else {
      this.currentTrackIndex = this.playlist.tracks.length - 1;
    }
    this.targetTrackPos = this.currentTrackIndex;
    this.preloadArtworkAround(this.currentTrackIndex);
    this.onPlaySound?.('click');
  }

  public jumpToTrack(index: number) {
    if (!this.playlist) return;
    this.currentTrackIndex = Math.max(0, Math.min(index, this.playlist.tracks.length - 1));
    this.targetTrackPos = this.currentTrackIndex;
    this.preloadArtworkAround(this.currentTrackIndex);
    this.onPlaySound?.('click');
  }

  public togglePlay() {
    this.isPlaying = !this.isPlaying;
    this.onPlaySound?.('click');
  }

  public toggleHeart() {
    if (!this.playlist) return;
    const track = this.playlist.tracks[this.currentTrackIndex];
    if (!track) return;

    const trackIdStr = String(track.id);
    if (this.likedTracks.has(trackIdStr)) {
      this.likedTracks.delete(trackIdStr);
    } else {
      this.likedTracks.add(trackIdStr);
    }
    this.onPlaySound?.('chime');
  }

  public startDrag(clientX: number) {
    this.isDragging = true;
    this.dragStartX = clientX;
    this.dragLastX = clientX;
    this.dragStartPos = this.targetTrackPos;
    this.dragVelocity = 0;
  }

  public dragMove(clientX: number, width: number) {
    if (!this.isDragging || !this.playlist) return;
    const deltaX = clientX - this.dragStartX;
    const discSpacing = computePlayerLayout(width, this.lastHeight).cdSpacing;
    this.targetTrackPos = this.dragStartPos - deltaX / discSpacing;

    this.dragVelocity = clientX - this.dragLastX;
    this.dragLastX = clientX;
  }

  public endDrag(width: number) {
    if (!this.isDragging || !this.playlist) return;
    this.isDragging = false;
    const discSpacing = computePlayerLayout(width, this.lastHeight).cdSpacing;
    const inertia = (-this.dragVelocity / discSpacing) * 2;
    const targetIdx = Math.round(this.targetTrackPos + inertia);
    this.currentTrackIndex = Math.max(0, Math.min(targetIdx, this.playlist.tracks.length - 1));
    this.targetTrackPos = this.currentTrackIndex;
    this.preloadArtworkAround(this.currentTrackIndex);
  }

  public resize(width: number, height: number, dpr = 1) {
    if (!width || !height || width <= 0 || height <= 0) return;
    this.lastHeight = height;
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.ctx.resetTransform();
    this.ctx.scale(dpr, dpr);

    this.hudCanvas.width = Math.floor(width * dpr);
    this.hudCanvas.height = Math.floor(height * dpr);
    this.hudCtx.resetTransform();
    this.hudCtx.scale(dpr, dpr);
  }

  private rebuildAmbientBackdrop(artwork?: HTMLImageElement) {
    const aCanvas = this.ambientCanvas;
    const aCtx = this.ambientCtx;
    if (!aCanvas || !aCtx) return;

    const w = aCanvas.width;
    const h = aCanvas.height;

    aCtx.save();
    aCtx.clearRect(0, 0, w, h);
    aCtx.fillStyle = '#000000';
    aCtx.fillRect(0, 0, w, h);

    // 1. Subtle Ausify warm-left + cool-upper-right studio base lighting
    //    Guarantees moody depth even for dark covers or before artwork finishes loading
    const warmGlow = aCtx.createRadialGradient(w * 0.34, h * 0.56, 6, w * 0.38, h * 0.56, w * 0.42);
    warmGlow.addColorStop(0, 'rgba(66, 44, 28, 0.52)');
    warmGlow.addColorStop(0.55, 'rgba(42, 26, 17, 0.24)');
    warmGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    aCtx.fillStyle = warmGlow;
    aCtx.fillRect(0, 0, w, h);

    const coolGlow = aCtx.createRadialGradient(w * 0.67, h * 0.34, 6, w * 0.65, h * 0.38, w * 0.36);
    coolGlow.addColorStop(0, 'rgba(54, 66, 74, 0.44)');
    coolGlow.addColorStop(0.55, 'rgba(30, 38, 44, 0.18)');
    coolGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    aCtx.fillStyle = coolGlow;
    aCtx.fillRect(0, 0, w, h);

    // 2. Heavily blurred active album artwork bloom (multi-pass downscale + blur)
    if (artwork && artwork.complete && artwork.naturalWidth > 0 && this.ambientWork1 && this.ambientWork2) {
      try {
        const w1 = this.ambientWork1;
        const w1Ctx = w1.getContext('2d');
        const w2 = this.ambientWork2;
        const w2Ctx = w2.getContext('2d');
        if (w1Ctx && w2Ctx) {
          w1Ctx.clearRect(0, 0, w1.width, w1.height);
          w1Ctx.imageSmoothingEnabled = true;
          w1Ctx.imageSmoothingQuality = 'high';
          w1Ctx.drawImage(artwork, 0, 0, w1.width, w1.height);

          w2Ctx.clearRect(0, 0, w2.width, w2.height);
          w2Ctx.imageSmoothingEnabled = true;
          w2Ctx.imageSmoothingQuality = 'high';
          w2Ctx.drawImage(w1, 0, 0, w2.width, w2.height);

          aCtx.save();
          aCtx.imageSmoothingEnabled = true;
          aCtx.imageSmoothingQuality = 'high';
          aCtx.globalAlpha = 0.32;
          try {
            aCtx.filter = 'blur(18px) saturate(1.1) brightness(0.76)';
          } catch {
            // Safari / fallback still gets ultra-smooth blur from 20px multi-pass downscale
          }
          const drawW = w * 0.94;
          const drawH = h * 1.18;
          aCtx.drawImage(w2, (w - drawW) / 2, (h - drawH) / 2, drawW, drawH);
          aCtx.filter = 'none';
          aCtx.restore();
        }
      } catch {
        // Ignore tainted-canvas or decoding issues; fallback studio ambience remains active
      }
    }

    // 3. Soft elliptical dark vignette fading smoothly to pure #000000 at corners & edges
    //    Matches Ausify reference: RGB ~ (24,20,18)/(28,32,35) behind CDs, (1,1,1) in corners
    aCtx.save();
    aCtx.translate(w * 0.5, h * 0.5);
    aCtx.scale(1.18, 0.92);
    const vignette = aCtx.createRadialGradient(0, 0, h * 0.22, 0, 0, h * 0.66);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(0.42, 'rgba(0, 0, 0, 0.14)');
    vignette.addColorStop(0.72, 'rgba(0, 0, 0, 0.62)');
    vignette.addColorStop(0.92, 'rgba(0, 0, 0, 0.94)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 1)');
    aCtx.fillStyle = vignette;
    aCtx.fillRect(-w, -h, w * 2, h * 2);
    aCtx.restore();

    aCtx.restore();
  }

  public render(width: number, height: number, time: number) {
    if (!width || !height || !this.playlist) return;
    this.lastHeight = height;
    const ctx = this.ctx;
    const hudCtx = this.hudCtx;
    ctx.clearRect(0, 0, width, height);
    hudCtx.clearRect(0, 0, width, height);

    const layout = computePlayerLayout(width, height);
    const {
      isMobile,
      margin,
      centerX,
      logoY,
      logoW,
      logoH,
      backY,
      cdRadius,
      cdDiameter,
      cdSpacing,
      cdCenterY,
      boxW,
      boxH,
      controlsY,
      bottomBoxH,
      bottomRowY,
    } = layout;

    // Smooth lerp to track position
    this.currentTrackPos += (this.targetTrackPos - this.currentTrackPos) * 0.14;

    if (this.isPlaying) {
      this.discSpinAngle += 0.035;
    }

    const tracks = this.playlist.tracks;
    const currentTrack = tracks[this.currentTrackIndex] || tracks[0];

    // ==========================================================
    // 0. BLURRED AMBIENT ALBUM-COVER BACKDROP (Matches Ausify Player!)
    //    (Fine analog 35mm film grain is composited on top in WebGL shader)
    // ==========================================================
    const activeArt = currentTrack?.artworkUrl
      ? this.artworkCache.get(currentTrack.artworkUrl)
      : undefined;
    const artLoaded = Boolean(activeArt && activeArt.complete && activeArt.naturalWidth > 0);
    const ambientKey = `${currentTrack?.id || 'empty'}|${artLoaded ? '1' : '0'}`;

    if (ambientKey !== this.activeAmbientKey) {
      if (this.prevAmbientCtx && this.ambientCanvas) {
        this.prevAmbientCtx.clearRect(0, 0, this.ambientCanvas.width, this.ambientCanvas.height);
        this.prevAmbientCtx.drawImage(this.ambientCanvas, 0, 0);
      }
      this.rebuildAmbientBackdrop(artLoaded ? activeArt : undefined);
      this.activeAmbientKey = ambientKey;
      this.ambientFade = 0;
    }

    if (this.ambientFade < 1) {
      this.ambientFade = Math.min(1, this.ambientFade + 0.06);
    }

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, height);

    if (this.ambientCanvas) {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      if (this.ambientFade < 1 && this.prevAmbientCanvas) {
        ctx.globalAlpha = 1 - this.ambientFade;
        ctx.drawImage(this.prevAmbientCanvas, 0, 0, width, height);
      }
      ctx.globalAlpha = this.ambientFade;
      ctx.drawImage(this.ambientCanvas, 0, 0, width, height);
      ctx.restore();
    }

    // ==========================================================
    // 1. CLEAN TOP HEADER BAR (#031 Logo + ♪ MUSIC PLAYER + ← BACK + LYRICS)
    // ==========================================================
    this.hitAreas.logo = { x: margin, y: logoY, w: logoW, h: logoH };

    if (this.logoImage && this.logoImage.complete) {
      const frameIndex = Math.floor((time * 18) % 42);
      const col = frameIndex % 4;
      const row = Math.floor(frameIndex / 4);
      const frameWidth = 512;
      const frameHeight = 2058 / 11;

      hudCtx.save();
      hudCtx.imageSmoothingEnabled = true;
      hudCtx.imageSmoothingQuality = 'high';
      if (this.hoveredElement === 'logo') {
        hudCtx.shadowColor = '#00f5d4';
        hudCtx.shadowBlur = 12;
      }
      hudCtx.drawImage(
        this.logoImage,
        col * frameWidth,
        row * frameHeight,
        frameWidth,
        frameHeight,
        Math.round(margin),
        Math.round(logoY),
        logoW,
        logoH
      );
      hudCtx.restore();
    } else if (this.logoLoadError) {
      hudCtx.save();
      hudCtx.textAlign = 'left';
      hudCtx.textBaseline = 'middle';
      hudCtx.fillStyle = '#FF7FEC';
      hudCtx.font = `700 ${isMobile ? 16 : 20}px ${CRISP_MONO_FONT}`;
      hudCtx.fillText('#031', Math.round(margin), Math.round(logoY + logoH / 2));
      hudCtx.restore();
    }

    // "♪ MUSIC PLAYER" label (crisp clean monospace — matches Ausify Image 1!)
    hudCtx.save();
    hudCtx.font = `600 ${isMobile ? 11.5 : 13}px ${CRISP_MONO_FONT}`;
    hudCtx.letterSpacing = '2px';
    hudCtx.fillStyle = '#FFFFFF';
    hudCtx.textBaseline = 'middle';
    if (isMobile) {
      hudCtx.textAlign = 'center';
      hudCtx.fillText('♪  MUSIC PLAYER', centerX, Math.round(logoY + logoH / 2));
    } else {
      hudCtx.textAlign = 'left';
      hudCtx.fillText('♪  MUSIC PLAYER', Math.round(margin + logoW + 24), Math.round(logoY + logoH / 2));
    }
    hudCtx.restore();

    // Top Right: Minimalist LYRICS trigger
    this.hitAreas.whatIsAusify = { x: 0, y: 0, w: 0, h: 0 };
    if (currentTrack && tracks.length > 0) {
      const hasLyrics = Boolean(currentTrack.lyrics && currentTrack.lyrics.trim().length > 0);
      const lrcText = hasLyrics ? '♪ LYRICS •' : '♪ LYRICS';
      hudCtx.save();
      hudCtx.font = `600 ${isMobile ? 11 : 12.5}px ${CRISP_MONO_FONT}`;
      hudCtx.letterSpacing = '1.4px';
      const lrcTextW = hudCtx.measureText(lrcText).width;
      const lrcPadX = isMobile ? 10 : 14;
      const lrcBoxW = Math.round(lrcTextW + lrcPadX * 2);
      const lrcBoxH = isMobile ? 28 : 32;
      const lrcBoxX = Math.round(width - margin - lrcBoxW);
      const lrcBoxY = Math.round(logoY + (logoH - lrcBoxH) / 2);

      this.hitAreas.lyricsBox = {
        x: lrcBoxX,
        y: lrcBoxY,
        w: lrcBoxW,
        h: lrcBoxH,
      };

      const isLrcHover = this.hoveredElement === 'lyricsBox';
      const accent = hasLyrics ? '#d7fa02' : '#FF7FEC';
      const lrcRadius = 8;
      hudCtx.fillStyle = isLrcHover ? accent : 'rgba(0, 0, 0, 0.72)';
      hudCtx.strokeStyle = isLrcHover ? accent : (hasLyrics ? 'rgba(215, 250, 2, 0.75)' : 'rgba(255, 127, 236, 0.6)');
      hudCtx.lineWidth = 1;
      hudCtx.beginPath();
      if (typeof hudCtx.roundRect === 'function') {
        hudCtx.roundRect(lrcBoxX + 0.5, lrcBoxY + 0.5, lrcBoxW - 1, lrcBoxH - 1, lrcRadius);
      } else {
        hudCtx.rect(lrcBoxX + 0.5, lrcBoxY + 0.5, lrcBoxW - 1, lrcBoxH - 1);
      }
      hudCtx.fill();
      hudCtx.stroke();

      hudCtx.fillStyle = isLrcHover ? '#000000' : (hasLyrics ? '#d7fa02' : '#FF7FEC');
      hudCtx.textAlign = 'center';
      hudCtx.textBaseline = 'middle';
      hudCtx.fillText(lrcText, Math.round(lrcBoxX + lrcBoxW / 2), Math.round(lrcBoxY + lrcBoxH / 2));
      hudCtx.restore();
    } else {
      this.hitAreas.lyricsBox = { x: 0, y: 0, w: 0, h: 0 };
    }

    // Second row left: ← BACK (returns to /daily selector)
    const backText = '← BACK';
    const backX = Math.round(margin + (isMobile ? 2 : 4));
    hudCtx.save();
    hudCtx.font = `600 ${isMobile ? 11.5 : 13}px ${CRISP_MONO_FONT}`;
    hudCtx.letterSpacing = '1.5px';
    const backW = hudCtx.measureText(backText).width;
    this.hitAreas.backBtn = {
      x: backX - 8,
      y: backY - 16,
      w: backW + 16,
      h: 32,
    };
    const isBackHover = this.hoveredElement === 'backBtn';
    hudCtx.fillStyle = isBackHover ? '#FFFFFF' : 'rgba(235, 128, 220, 0.9)';
    hudCtx.textAlign = 'left';
    hudCtx.textBaseline = 'middle';
    hudCtx.fillText(backText, backX, Math.round(backY));
    hudCtx.restore();

    // ==========================================================
    // 3. CD DISCS CAROUSEL & 3-BOX CONTROLS (Optically Centered!)
    //    (Track Title, Artist & 6 SVG Streaming Logos render crisply in TrackInfoOverlay)
    // ==========================================================
    this.hitAreas.streaming = [];

    if (currentTrack && tracks.length > 0) {
      // ==========================================================
      // 4. CIRCULAR CD DISCS CAROUSEL (Active Cover + Silver Holographic Side Discs!)
      // ==========================================================
      this.hitAreas.discs = [];

      const centerIdx = Math.round(this.currentTrackPos);
      const renderMin = Math.max(0, centerIdx - 4);
      const renderMax = Math.min(tracks.length - 1, centerIdx + 4);

      for (let idx = renderMin; idx <= renderMax; idx++) {
        const track = tracks[idx];
        const relPos = idx - this.currentTrackPos;
        const screenX = centerX + relPos * cdSpacing;

        if (screenX < -cdRadius - 20 || screenX > width + cdRadius + 20) continue;

        const dist = Math.abs(relPos);
        const isCenterDisc = dist < 0.45;
        // Smooth morph: 0 = full vivid cover art (center), 1 = silver holographic CD (side!)
        const silverMix = Math.min(1, Math.max(0, (dist - 0.12) / 0.58));
        const alpha = Math.max(0.55, 1.0 - dist * 0.14);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(screenX, cdCenterY);

        // --- 1. CIRCLE CLIP FOR DISC ---
        ctx.beginPath();
        ctx.arc(0, 0, cdRadius, 0, Math.PI * 2);
        ctx.clip();

        // --- 2. SILVER HOLOGRAPHIC CD BASE (Visible on side discs + smooth transition!) ---
        if (silverMix > 0.02) {
          drawSilverHolographicCd(ctx, cdRadius, idx * 0.85 + relPos * 0.35);
        }

        // --- 3. ALBUM ARTWORK ON ACTIVE DISC (Smoothly fades in as disc enters center!) ---
        if (silverMix < 0.98) {
          ctx.save();
          ctx.globalAlpha = alpha * (1 - silverMix);
          if (isCenterDisc && this.isPlaying) {
            ctx.rotate(this.discSpinAngle);
          }

          const artwork = this.artworkCache.get(track.artworkUrl || '');
          if (artwork && artwork.complete && artwork.naturalWidth > 0) {
            ctx.drawImage(artwork, -cdRadius, -cdRadius, cdDiameter, cdDiameter);
          } else {
            // Sleek silver-tinted printed disc fallback when cover hasn't loaded
            drawSilverHolographicCd(ctx, cdRadius, 0.4);
            ctx.fillStyle = 'rgba(18, 12, 24, 0.55)';
            ctx.fillRect(-cdRadius, -cdRadius, cdDiameter, cdDiameter);
            ctx.fillStyle = '#FF7FEC';
            ctx.font = `bold ${isMobile ? 11 : 13}px "Merchant Copy", monospace`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(track.name.slice(0, 18), 0, -cdRadius * 0.48);
          }

          // Subtle glossy CD surface reflection on cover art
          const sheen = ctx.createLinearGradient(-cdRadius, -cdRadius, cdRadius, cdRadius);
          sheen.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
          sheen.addColorStop(0.35, 'rgba(255, 255, 255, 0.0)');
          sheen.addColorStop(0.65, 'rgba(255, 127, 236, 0.05)');
          sheen.addColorStop(1, 'rgba(255, 255, 255, 0.14)');
          ctx.fillStyle = sheen;
          ctx.fillRect(-cdRadius, -cdRadius, cdDiameter, cdDiameter);
          ctx.restore();
        }

        // --- 4. REALISTIC TRANSLUCENT GLASS CD CENTER HUB & SPINDLE HOLE ---
        // Frosted clear acrylic outer hub ring (matches Image 1!)
        ctx.beginPath();
        ctx.arc(0, 0, cdRadius * 0.28, 0, Math.PI * 2);
        ctx.fillStyle = silverMix > 0.5 ? 'rgba(65, 65, 72, 0.55)' : 'rgba(180, 180, 190, 0.24)';
        ctx.fill();
        ctx.strokeStyle = silverMix > 0.5 ? 'rgba(150, 150, 160, 0.35)' : 'rgba(255, 255, 255, 0.52)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Inner clamping ring
        ctx.beginPath();
        ctx.arc(0, 0, cdRadius * 0.20, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(22, 20, 26, 0.48)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Dark center spindle hole
        ctx.beginPath();
        ctx.arc(0, 0, cdRadius * 0.11, 0, Math.PI * 2);
        ctx.fillStyle = '#0c0a0d';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 0.9;
        ctx.stroke();

        // Clean outer metallic rim
        ctx.beginPath();
        ctx.arc(0, 0, cdRadius - 0.6, 0, Math.PI * 2);
        ctx.strokeStyle = isCenterDisc ? 'rgba(255, 255, 255, 0.45)' : 'rgba(200, 200, 210, 0.22)';
        ctx.lineWidth = 1.1;
        ctx.stroke();

        ctx.restore();

        this.hitAreas.discs.push({
          index: idx,
          x: screenX,
          y: cdCenterY,
          radius: cdRadius,
        });

        // Pink pixel heart below CD disc if track is liked
        const isTrackLiked = this.likedTracks.has(String(track.id)) || this.likedTracks.has(track.id);
        if (isTrackLiked) {
          const heartW = 19;
          const heartH = 16;
          const heartX = screenX - heartW / 2;
          const heartY = cdCenterY + cdRadius + (isMobile ? 10 : 14);

          hudCtx.save();
          hudCtx.globalAlpha = alpha;
          hudCtx.shadowColor = '#FF7FEC';
          hudCtx.shadowBlur = 5;
          const trackHeart = this.controlImages.get('track-heart');
          if (trackHeart && trackHeart.complete && trackHeart.naturalWidth > 0) {
            hudCtx.drawImage(trackHeart, heartX, heartY, heartW, heartH);
          } else {
            drawPixelHeart(hudCtx, screenX, heartY + heartH / 2, '#FF7FEC');
          }
          hudCtx.restore();
        }
      }

      // ==========================================================
      // 5. THREE CONTROL BOXES BELOW ACTIVE DISC: [ ♥ ]  [ ▶/❚❚ ]  [ ►► ]
      // ==========================================================
      const boxGap = isMobile ? 8 : 10;

      const totalBoxesW = boxW * 3 + boxGap * 2;
      const startBoxX = Math.round(centerX - totalBoxesW / 2);

      // --- Box 1: [ ♥ ] Heart button ---
      const box1X = startBoxX;
      this.hitAreas.heartBox = { x: box1X, y: controlsY, w: boxW, h: boxH };
      const isHeartHover = this.hoveredElement === 'heartBox';
      const isCurrentLiked =
        this.likedTracks.has(String(currentTrack.id)) || this.likedTracks.has(currentTrack.id);
      const heartSpriteName = isHeartHover
        ? 'heart-hover'
        : isCurrentLiked
          ? 'heart-active'
          : 'heart';
      const heartSprite = this.controlImages.get(heartSpriteName);

      hudCtx.save();
      hudCtx.imageSmoothingEnabled = true;
      hudCtx.imageSmoothingQuality = 'high';
      if (heartSprite && heartSprite.complete && heartSprite.naturalWidth > 0) {
        hudCtx.drawImage(heartSprite, box1X, controlsY, boxW, boxH);
      } else {
        hudCtx.fillStyle = isHeartHover || isCurrentLiked ? '#FF7FEC' : '#000000';
        hudCtx.fillRect(box1X, controlsY, boxW, boxH);
        hudCtx.strokeStyle = '#FF7FEC';
        hudCtx.lineWidth = 1.5;
        hudCtx.strokeRect(box1X, controlsY, boxW, boxH);
        drawPixelHeart(
          hudCtx,
          box1X + boxW / 2,
          controlsY + boxH / 2,
          isHeartHover || isCurrentLiked ? '#000000' : '#FF7FEC',
          isMobile ? 2.0 : 2.3
        );
      }
      hudCtx.restore();

      // --- Box 2: [ ▶ ] / [ ❚❚ ] Play/Pause button ---
      const box2X = startBoxX + boxW + boxGap;
      this.hitAreas.playBox = { x: box2X, y: controlsY, w: boxW, h: boxH };
      const isPlayHover = this.hoveredElement === 'playBox';

      const playSpriteName = this.isPlaying
        ? (isPlayHover ? 'pause-hover' : 'pause')
        : (isPlayHover ? 'play-hover' : 'play');
      const playSprite = this.controlImages.get(playSpriteName);

      hudCtx.save();
      hudCtx.imageSmoothingEnabled = true;
      hudCtx.imageSmoothingQuality = 'high';
      if (playSprite && playSprite.complete && playSprite.naturalWidth > 0) {
        hudCtx.drawImage(playSprite, box2X, controlsY, boxW, boxH);
      } else {
        hudCtx.fillStyle = isPlayHover ? '#FF7FEC' : '#000000';
        hudCtx.fillRect(box2X, controlsY, boxW, boxH);
        hudCtx.strokeStyle = '#FF7FEC';
        hudCtx.lineWidth = 1.5;
        hudCtx.strokeRect(box2X, controlsY, boxW, boxH);
        const iconColor = isPlayHover ? '#000000' : '#FF7FEC';
        if (this.isPlaying) {
          drawPixelPause(hudCtx, box2X + boxW / 2, controlsY + boxH / 2, iconColor, isMobile ? 1.0 : 1.15);
        } else {
          drawPixelPlay(hudCtx, box2X + boxW / 2, controlsY + boxH / 2, iconColor, isMobile ? 1.0 : 1.15);
        }
      }
      hudCtx.restore();

      // --- Box 3: [ ►► ] Next track button ---
      const box3X = startBoxX + (boxW + boxGap) * 2;
      this.hitAreas.nextBox = { x: box3X, y: controlsY, w: boxW, h: boxH };
      const isNextHover = this.hoveredElement === 'nextBox';

      const skipSprite = this.controlImages.get(isNextHover ? 'skip-hover' : 'skip');

      hudCtx.save();
      hudCtx.imageSmoothingEnabled = true;
      hudCtx.imageSmoothingQuality = 'high';
      if (skipSprite && skipSprite.complete && skipSprite.naturalWidth > 0) {
        hudCtx.drawImage(skipSprite, box3X, controlsY, boxW, boxH);
      } else {
        hudCtx.fillStyle = isNextHover ? '#FF7FEC' : '#000000';
        hudCtx.fillRect(box3X, controlsY, boxW, boxH);
        hudCtx.strokeStyle = '#FF7FEC';
        hudCtx.lineWidth = 1.5;
        hudCtx.strokeRect(box3X, controlsY, boxW, boxH);
        const iconColor = isNextHover ? '#000000' : '#FF7FEC';
        drawPixelNext(hudCtx, box3X + boxW / 2, controlsY + boxH / 2, iconColor, isMobile ? 1.0 : 1.15);
      }
      hudCtx.restore();

    } else {
      // --- EMPTY PLAYLIST STATE ---
      this.hitAreas.discs = [];
      this.hitAreas.streaming = [];
      this.hitAreas.heartBox = { x: 0, y: 0, w: 0, h: 0 };
      this.hitAreas.playBox = { x: 0, y: 0, w: 0, h: 0 };
      this.hitAreas.nextBox = { x: 0, y: 0, w: 0, h: 0 };
      this.hitAreas.lyricsBox = { x: 0, y: 0, w: 0, h: 0 };

      hudCtx.save();
      hudCtx.font = `${isMobile ? 18 : 22}px "Merchant Copy Doublesize", monospace`;
      hudCtx.fillStyle = '#FF7FEC';
      hudCtx.textAlign = 'center';
      hudCtx.textBaseline = 'middle';
      hudCtx.shadowColor = '#FF7FEC';
      hudCtx.shadowBlur = 8;
      hudCtx.fillText(`(( PLAYLIST ${this.playlist.name} IS EMPTY ))`, centerX, height * 0.42);

      hudCtx.font = `${isMobile ? 11 : 13}px "Merchant Copy", monospace`;
      hudCtx.fillStyle = '#00f5d4';
      hudCtx.shadowColor = '#00f5d4';
      hudCtx.shadowBlur = 6;
      hudCtx.fillText('UPLOAD AUDIO & SYNCED LRC LYRICS IN DASHBOARD', centerX, height * 0.48);

      const btnW = isMobile ? 220 : 260;
      const btnH = 38;
      const btnX = centerX - btnW / 2;
      const btnY = height * 0.54;
      const isDashHover = this.hoveredElement === 'goToDashboard';

      hudCtx.fillStyle = isDashHover ? '#00f5d4' : '#000000';
      hudCtx.fillRect(btnX, btnY, btnW, btnH);
      hudCtx.strokeStyle = '#00f5d4';
      hudCtx.lineWidth = 1.5;
      hudCtx.strokeRect(btnX, btnY, btnW, btnH);

      hudCtx.fillStyle = isDashHover ? '#000000' : '#00f5d4';
      hudCtx.font = 'bold 12px monospace';
      hudCtx.textAlign = 'center';
      hudCtx.textBaseline = 'middle';
      hudCtx.fillText('[ ➕ OPEN DASHBOARD ]', centerX, btnY + btnH / 2);
      hudCtx.restore();

      this.hitAreas.goToDashboard = { x: btnX, y: btnY, w: btnW, h: btnH };
    }

    // ==========================================================
    // 6. BOTTOM BAR (Exact Ausify Image 1 Spec: [ PLAYLIST ▼ | ↻ ])
    // ==========================================================
    const displayName = this.playlist.name === '123' ? '031' : this.playlist.name;
    const dayIndex = DAILY_LETTER_MAP[this.playlist.name] || 23;
    const labelText = `DAILY ${dayIndex} - ${displayName}`;

    // Remove HOW TO DEFY clutter on both desktop & mobile (matches Image 1!)
    this.hitAreas.howToDefy = { x: 0, y: 0, w: 0, h: 0 };

    const repeatW = isMobile ? 44 : 46;
    const likesIconW = 44;

    let selFontSize = isMobile ? 11.5 : 13;
    hudCtx.font = `600 ${selFontSize}px ${CRISP_MONO_FONT}`;
    hudCtx.letterSpacing = isMobile ? '0.6px' : '1.2px';
    let textW = hudCtx.measureText(labelText).width;
    const arrowW = 8;
    const arrowGap = 8;
    let totalContentW = textW + arrowGap + arrowW;

    const minPad = isMobile ? 18 : 24;
    let selBoxW = Math.max(isMobile ? 156 : 194, Math.ceil(totalContentW + minPad * 2));
    const maxSelBoxW = isMobile
      ? Math.max(132, width - repeatW - likesIconW - 36)
      : Math.min(300, width - 260);
    if (selBoxW > maxSelBoxW) selBoxW = maxSelBoxW;

    while (totalContentW > selBoxW - 22 && selFontSize > 9.5) {
      selFontSize -= 0.5;
      hudCtx.font = `600 ${selFontSize}px ${CRISP_MONO_FONT}`;
      textW = hudCtx.measureText(labelText).width;
      totalContentW = textW + arrowGap + arrowW;
    }

    const combinedW = selBoxW + repeatW;
    const selX = isMobile
      ? Math.round(Math.max(12, centerX - (combinedW + 12 + likesIconW) / 2))
      : Math.round(centerX - combinedW / 2);
    const repeatX = selX + selBoxW;

    // 1. Center-Left: [ DAILY 23 - 031 ▼ ]
    this.hitAreas.dailySelector = {
      x: selX,
      y: bottomRowY,
      w: selBoxW,
      h: bottomBoxH,
    };

    const isSelHover = this.hoveredElement === 'dailySelector';
    hudCtx.save();
    hudCtx.fillStyle = isSelHover ? '#FF7FEC' : '#000000';
    hudCtx.fillRect(selX, bottomRowY, selBoxW, bottomBoxH);
    hudCtx.strokeStyle = '#FF7FEC';
    hudCtx.lineWidth = 1.2;
    hudCtx.beginPath();
    hudCtx.moveTo(selX + 0.5, height);
    hudCtx.lineTo(selX + 0.5, bottomRowY + 0.5);
    hudCtx.lineTo(selX + selBoxW - 0.5, bottomRowY + 0.5);
    hudCtx.lineTo(selX + selBoxW - 0.5, height);
    hudCtx.stroke();

    const textColor = isSelHover ? '#000000' : '#FF7FEC';
    hudCtx.fillStyle = textColor;
    hudCtx.font = `600 ${selFontSize}px ${CRISP_MONO_FONT}`;
    hudCtx.letterSpacing = isMobile ? '0.6px' : '1.2px';
    hudCtx.textAlign = 'left';
    hudCtx.textBaseline = 'middle';

    const contentStartX = Math.round(selX + (selBoxW - totalContentW) / 2);
    hudCtx.fillText(labelText, contentStartX, Math.round(bottomRowY + bottomBoxH / 2));

    const arrowCx = Math.round(contentStartX + textW + arrowGap + arrowW / 2);
    const arrowCy = Math.round(bottomRowY + bottomBoxH / 2);
    drawPixelDownArrow(hudCtx, arrowCx, arrowCy, textColor);
    hudCtx.restore();

    // 2. Attached Right Square: [ ↻ ] Repeat/Loop toggle (Matches Ausify Image 1!)
    this.hitAreas.repeatBox = {
      x: repeatX,
      y: bottomRowY,
      w: repeatW,
      h: bottomBoxH,
    };

    const isRepeatHover = this.hoveredElement === 'repeatBox';
    const isRepeatFilled = isRepeatHover || this.isRepeat;
    hudCtx.save();
    hudCtx.fillStyle = isRepeatFilled ? '#FF7FEC' : '#000000';
    hudCtx.fillRect(repeatX, bottomRowY, repeatW, bottomBoxH);
    hudCtx.strokeStyle = '#FF7FEC';
    hudCtx.lineWidth = 1.2;
    hudCtx.beginPath();
    hudCtx.moveTo(repeatX, bottomRowY + 0.5);
    hudCtx.lineTo(repeatX + repeatW - 0.5, bottomRowY + 0.5);
    hudCtx.lineTo(repeatX + repeatW - 0.5, height);
    hudCtx.stroke();

    drawRepeatIcon(
      hudCtx,
      Math.round(repeatX + repeatW / 2),
      Math.round(bottomRowY + bottomBoxH / 2),
      isRepeatFilled ? '#000000' : '#FF7FEC'
    );
    hudCtx.restore();

    // 3. Mobile Right Icon Button: [ 💌 ] My Likes (Desktop uses tilted pink MyLikesDrawer card!)
    if (isMobile) {
      const rightBtnX = repeatX + repeatW + 12;
      this.hitAreas.myLikesCard = {
        x: rightBtnX,
        y: bottomRowY,
        w: likesIconW,
        h: bottomBoxH,
      };

      const isLikesHover = this.hoveredElement === 'myLikesCard';
      hudCtx.save();
      hudCtx.fillStyle = isLikesHover ? '#FF7FEC' : '#000000';
      hudCtx.fillRect(rightBtnX, bottomRowY, likesIconW, bottomBoxH);
      hudCtx.strokeStyle = '#FF7FEC';
      hudCtx.lineWidth = 1.4;
      hudCtx.beginPath();
      hudCtx.moveTo(rightBtnX, height);
      hudCtx.lineTo(rightBtnX, bottomRowY);
      hudCtx.lineTo(rightBtnX + likesIconW, bottomRowY);
      hudCtx.lineTo(rightBtnX + likesIconW, height);
      hudCtx.stroke();

      const listSprite = this.controlImages.get(isLikesHover ? 'list-hover' : 'list');
      const lW = 19;
      const lH = 27;
      const lX = Math.round(rightBtnX + (likesIconW - lW) / 2);
      const lY = bottomRowY + 7;
      if (listSprite && listSprite.complete && listSprite.naturalWidth > 0) {
        hudCtx.drawImage(listSprite, lX, lY, lW, lH);
      } else {
        const lColor = isLikesHover ? '#000000' : '#FF7FEC';
        hudCtx.strokeStyle = lColor;
        hudCtx.lineWidth = 1.2;
        hudCtx.strokeRect(lX, lY, lW, lH);
        drawPixelHeart(hudCtx, lX + lW / 2, lY + lH / 2, lColor, 1.2);
      }
      hudCtx.restore();
    } else {
      this.hitAreas.myLikesCard = { x: 0, y: 0, w: 0, h: 0 };
    }
  }

  public checkHit(mouseX: number, mouseY: number): string | null {
    const check = (box: { x: number; y: number; w: number; h: number }) =>
      mouseX >= box.x && mouseX <= box.x + box.w && mouseY >= box.y && mouseY <= box.y + box.h;

    if (check(this.hitAreas.logo)) return 'logo';
    if (check(this.hitAreas.backBtn)) return 'backBtn';
    if (check(this.hitAreas.whatIsAusify)) return 'whatIsAusify';
    if (check(this.hitAreas.heartBox)) return 'heartBox';
    if (check(this.hitAreas.playBox)) return 'playBox';
    if (check(this.hitAreas.nextBox)) return 'nextBox';
    if (this.hitAreas.lyricsBox && check(this.hitAreas.lyricsBox)) return 'lyricsBox';
    if (this.hitAreas.goToDashboard && check(this.hitAreas.goToDashboard)) return 'goToDashboard';
    if (check(this.hitAreas.howToDefy)) return 'howToDefy';
    if (check(this.hitAreas.dailySelector)) return 'dailySelector';
    if (check(this.hitAreas.repeatBox)) return 'repeatBox';
    if (check(this.hitAreas.myLikesCard)) return 'myLikesCard';

    // Discs
    for (const d of this.hitAreas.discs) {
      const dx = mouseX - d.x;
      const dy = mouseY - d.y;
      if (dx * dx + dy * dy <= d.radius * d.radius) {
        return `disc_${d.index}`;
      }
    }

    // Streaming
    for (const s of this.hitAreas.streaming) {
      if (check(s)) return `stream_${s.service}`;
    }

    return null;
  }
}

function drawSilverHolographicCd(
  ctx: CanvasRenderingContext2D,
  radius: number,
  angleOffset: number
) {
  // Metallic silver radial base
  const base = ctx.createRadialGradient(0, 0, radius * 0.14, 0, 0, radius);
  base.addColorStop(0, '#44444b');
  base.addColorStop(0.28, '#5f5f68');
  base.addColorStop(0.62, '#70707a');
  base.addColorStop(0.88, '#5b5b64');
  base.addColorStop(1, '#47474f');
  ctx.fillStyle = base;
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);

  // Subtle holographic conical rainbow diffraction streaks (Ausify silver CD reflection)
  if (typeof ctx.createConicGradient === 'function') {
    const conic = ctx.createConicGradient(angleOffset, 0, 0);
    conic.addColorStop(0.0, 'rgba(255, 255, 255, 0.22)');
    conic.addColorStop(0.08, 'rgba(130, 235, 215, 0.16)');
    conic.addColorStop(0.16, 'rgba(255, 140, 225, 0.16)');
    conic.addColorStop(0.25, 'rgba(120, 120, 130, 0.06)');
    conic.addColorStop(0.38, 'rgba(20, 20, 25, 0.24)');
    conic.addColorStop(0.50, 'rgba(255, 255, 255, 0.20)');
    conic.addColorStop(0.58, 'rgba(145, 240, 175, 0.15)');
    conic.addColorStop(0.66, 'rgba(175, 150, 255, 0.16)');
    conic.addColorStop(0.76, 'rgba(110, 110, 120, 0.05)');
    conic.addColorStop(0.88, 'rgba(20, 20, 25, 0.22)');
    conic.addColorStop(1.0, 'rgba(255, 255, 255, 0.22)');
    ctx.fillStyle = conic;
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  }

  // Subtle top-left studio sheen
  const gloss = ctx.createLinearGradient(-radius, -radius, radius, radius);
  gloss.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
  gloss.addColorStop(0.5, 'rgba(255, 255, 255, 0.0)');
  gloss.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
  ctx.fillStyle = gloss;
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
}

function drawRepeatIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'square';
  const w = 7;
  const h = 5;

  // Top arrow (left -> right -> down)
  ctx.beginPath();
  ctx.moveTo(cx - w, cy);
  ctx.lineTo(cx - w, cy - h);
  ctx.lineTo(cx + w, cy - h);
  ctx.lineTo(cx + w, cy - 1);
  ctx.stroke();

  // Bottom arrow (right -> left -> up)
  ctx.beginPath();
  ctx.moveTo(cx + w, cy + 1);
  ctx.lineTo(cx + w, cy + h);
  ctx.lineTo(cx - w, cy + h);
  ctx.lineTo(cx - w, cy + 2);
  ctx.stroke();

  // Right downward arrowhead
  ctx.beginPath();
  ctx.moveTo(cx + w - 3, cy - 2);
  ctx.lineTo(cx + w + 3, cy - 2);
  ctx.lineTo(cx + w, cy + 2);
  ctx.closePath();
  ctx.fill();

  // Left upward arrowhead
  ctx.beginPath();
  ctx.moveTo(cx - w - 3, cy + 2);
  ctx.lineTo(cx - w + 3, cy + 2);
  ctx.lineTo(cx - w, cy - 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPixelHeart(ctx: CanvasRenderingContext2D, cx: number, cy: number, color: string, scale = 2.1) {
  ctx.save();
  ctx.fillStyle = color;
  const p = scale;
  const startX = cx - (16 * p) / 2;
  const startY = cy - (14 * p) / 2;
  const rows = [
    '  ████    ████  ',
    ' ██████  ██████ ',
    '████████████████',
    '████████████████',
    '████████████████',
    ' ██████████████ ',
    ' ██████████████ ',
    '  ████████████  ',
    '   ██████████   ',
    '    ████████    ',
    '     ██████     ',
    '      ████      ',
    '       ██       ',
  ];
  rows.forEach((r, rowIdx) => {
    for (let colIdx = 0; colIdx < r.length; colIdx++) {
      if (r[colIdx] === '█') {
        ctx.fillRect(startX + colIdx * p, startY + rowIdx * p, p, p);
      }
    }
  });
  ctx.restore();
}

function drawPixelDownArrow(ctx: CanvasRenderingContext2D, cx: number, cy: number, color: string) {
  ctx.save();
  ctx.fillStyle = color;
  const x = Math.round(cx);
  const y = Math.round(cy);
  // 8px wide at top, 7px high pixel triangle matching reference
  ctx.fillRect(x - 4, y - 3, 8, 1);
  ctx.fillRect(x - 3, y - 2, 6, 2);
  ctx.fillRect(x - 2, y,     4, 2);
  ctx.fillRect(x - 1, y + 2, 2, 2);
  ctx.restore();
}

function drawPixelPause(ctx: CanvasRenderingContext2D, cx: number, cy: number, color: string, scale = 1.0) {
  ctx.save();
  ctx.fillStyle = color;
  const barW = Math.round(6 * scale);
  const barH = Math.round(22 * scale);
  const gap = Math.round(8 * scale);
  ctx.fillRect(cx - gap / 2 - barW, cy - barH / 2, barW, barH);
  ctx.fillRect(cx + gap / 2, cy - barH / 2, barW, barH);
  ctx.restore();
}

function drawPixelPlay(ctx: CanvasRenderingContext2D, cx: number, cy: number, color: string, scale = 1.0) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  const size = Math.round(13 * scale);
  ctx.moveTo(cx - size * 0.7, cy - size);
  ctx.lineTo(cx + size, cy);
  ctx.lineTo(cx - size * 0.7, cy + size);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPixelNext(ctx: CanvasRenderingContext2D, cx: number, cy: number, color: string, scale = 1.0) {
  ctx.save();
  ctx.fillStyle = color;
  const size = Math.round(12 * scale);
  const gap = Math.round(13 * scale);
  // Triangle 1
  ctx.beginPath();
  ctx.moveTo(cx - gap, cy - size);
  ctx.lineTo(cx - gap + size * 1.1, cy);
  ctx.lineTo(cx - gap, cy + size);
  ctx.closePath();
  ctx.fill();
  // Triangle 2
  ctx.beginPath();
  ctx.moveTo(cx + 1, cy - size);
  ctx.lineTo(cx + 1 + size * 1.1, cy);
  ctx.lineTo(cx + 1, cy + size);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
