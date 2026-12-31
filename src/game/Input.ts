const PREVENT_CODES = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

const STICK_RADIUS = 44;
const STICK_VISUAL_RADIUS = 32;
const STICK_HALF_SIZE = 52;
const STICK_DEADZONE = 0.08;
const TOUCH_STICK_ZONE = 0.48;

/**
 * Eingabe für Desktop und Touch:
 *  - Desktop: Tastatur + Maus-Ziehen (Schiff folgt Zeiger, Auto-Feuer).
 *  - Touch: linker Bildschirmbereich = dynamischer virtueller Joystick,
 *    rechter Bereich = Feuerknopf (halten). Multitouch-fähig.
 */
export class Input {
  private readonly keys = new Set<string>();
  private readonly pressed = new Set<string>();
  private readonly canvas: HTMLCanvasElement;

  pointerDown = false;
  pointerJustDown = false;
  pointerX = 0;
  pointerY = 0;
  pointerNdcX = 0;
  pointerNdcY = 0;

  stickActive = false;
  stickX = 0;
  stickY = 0;

  private mousePointerId: number | null = null;
  private stickPointerId: number | null = null;
  private readonly firePointers = new Set<number>();
  private stickCenterX = 0;
  private stickCenterY = 0;

  private readonly stickEl: HTMLElement | null;
  private readonly fireEl: HTMLElement | null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.stickEl = document.getElementById('touch-stick');
    this.fireEl = document.getElementById('touch-fire');

    window.addEventListener('keydown', (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (PREVENT_CODES.has(event.code)) event.preventDefault();
      if (!event.repeat && !this.keys.has(event.code)) this.pressed.add(event.code);
      this.keys.add(event.code);
    });

    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });

    window.addEventListener('blur', () => this.clearHeld());

    canvas.addEventListener('pointerdown', (event) => this.onPointerDown(event));
    canvas.addEventListener('pointermove', (event) => this.onPointerMove(event));
    const release = (event: PointerEvent): void => this.onPointerRelease(event);
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('lostpointercapture', release);
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  private capture(event: PointerEvent): void {
    try {
      this.canvas.setPointerCapture(event.pointerId);
    } catch {
      // Pointer Capture ist optional (z. B. bei synthetischen Events).
    }
  }

  private onPointerDown(event: PointerEvent): void {
    if (event.pointerType === 'mouse') {
      if (event.button !== 0) return;
      this.pointerDown = true;
      this.pointerJustDown = true;
      this.mousePointerId = event.pointerId;
      this.updateMousePointer(event);
      this.capture(event);
      event.preventDefault();
      return;
    }

    const rect = this.canvas.getBoundingClientRect();
    const relX = (event.clientX - rect.left) / Math.max(1, rect.width);

    if (relX < TOUCH_STICK_ZONE) {
      if (this.stickPointerId !== null) return;
      this.stickPointerId = event.pointerId;
      this.stickCenterX = event.clientX;
      this.stickCenterY = event.clientY;
      this.stickActive = true;
      this.stickX = 0;
      this.stickY = 0;
      this.capture(event);
      this.updateStickUi(0, 0, true);
    } else {
      this.firePointers.add(event.pointerId);
      this.capture(event);
      this.updateFireUi();
    }
    event.preventDefault();
  }

  private onPointerMove(event: PointerEvent): void {
    if (event.pointerType === 'mouse') {
      this.updateMousePointer(event);
      return;
    }
    if (event.pointerId !== this.stickPointerId) return;

    const rawX = event.clientX - this.stickCenterX;
    const rawY = event.clientY - this.stickCenterY;
    const length = Math.hypot(rawX, rawY);
    if (length <= STICK_RADIUS * STICK_DEADZONE) {
      this.stickX = 0;
      this.stickY = 0;
      this.updateStickUi(0, 0, true);
      return;
    }
    const clamped = Math.min(1, length / STICK_RADIUS);
    this.stickX = (rawX / length) * clamped;
    this.stickY = (rawY / length) * clamped;
    this.updateStickUi(this.stickX * STICK_VISUAL_RADIUS, this.stickY * STICK_VISUAL_RADIUS, true);
  }

  private onPointerRelease(event: PointerEvent): void {
    if (event.pointerType === 'mouse' || event.pointerId === this.mousePointerId) {
      if (event.pointerId === this.mousePointerId || this.mousePointerId === null) {
        this.pointerDown = false;
        this.mousePointerId = null;
      }
    }
    if (event.pointerId === this.stickPointerId) {
      this.resetStick();
    }
    if (this.firePointers.delete(event.pointerId)) {
      this.updateFireUi();
    }
    try {
      if (event.type !== 'lostpointercapture' && this.canvas.hasPointerCapture(event.pointerId)) {
        this.canvas.releasePointerCapture(event.pointerId);
      }
    } catch {
      // optional
    }
  }

  private updateMousePointer(event: PointerEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    this.pointerX = event.clientX;
    this.pointerY = event.clientY;
    this.pointerNdcX = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    this.pointerNdcY = -((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
  }

  private resetStick(): void {
    this.stickPointerId = null;
    this.stickActive = false;
    this.stickX = 0;
    this.stickY = 0;
    this.updateStickUi(0, 0, false);
  }

  private updateStickUi(offsetX: number, offsetY: number, active: boolean): void {
    const el = this.stickEl;
    if (!el) return;
    el.classList.toggle('is-active', active);
    if (active) {
      const rect = this.canvas.getBoundingClientRect();
      el.style.left = `${this.stickCenterX - rect.left - STICK_HALF_SIZE}px`;
      el.style.top = `${this.stickCenterY - rect.top - STICK_HALF_SIZE}px`;
      el.style.right = 'auto';
      el.style.bottom = 'auto';
      el.style.setProperty('--jx', `${offsetX}px`);
      el.style.setProperty('--jy', `${offsetY}px`);
    } else {
      el.style.left = '';
      el.style.top = '';
      el.style.right = '';
      el.style.bottom = '';
      el.style.setProperty('--jx', '0px');
      el.style.setProperty('--jy', '0px');
    }
  }

  private updateFireUi(): void {
    this.fireEl?.classList.toggle('is-firing', this.firePointers.size > 0);
  }

  held(code: string): boolean {
    return this.keys.has(code);
  }

  wasPressed(code: string): boolean {
    return this.pressed.has(code);
  }

  get moveX(): number {
    return (this.held('KeyD') || this.held('ArrowRight') ? 1 : 0) - (this.held('KeyA') || this.held('ArrowLeft') ? 1 : 0);
  }

  get moveZ(): number {
    return (this.held('KeyS') || this.held('ArrowDown') ? 1 : 0) - (this.held('KeyW') || this.held('ArrowUp') ? 1 : 0);
  }

  get firing(): boolean {
    return (
      this.pointerDown ||
      this.firePointers.size > 0 ||
      this.held('Space') ||
      this.held('KeyJ')
    );
  }

  get focusing(): boolean {
    return this.held('ShiftLeft') || this.held('ShiftRight');
  }

  get confirm(): boolean {
    return this.wasPressed('Enter') || this.wasPressed('NumpadEnter');
  }

  clearHeld(): void {
    this.keys.clear();
    this.pointerDown = false;
    this.mousePointerId = null;
    this.firePointers.clear();
    this.updateFireUi();
    if (this.stickPointerId !== null || this.stickActive) this.resetStick();
  }

  endFrame(): void {
    this.pressed.clear();
    this.pointerJustDown = false;
  }
}
