import { Vector2 } from '../models/Vector2';
import { Shape } from '../models/Shape';

const ROTATION_HANDLE_OFFSET = 30;
const ROTATION_HANDLE_RADIUS = 12;
const HANDLE_HIT_RADIUS = 22;

const ZOOM_MIN = 0.1;
const ZOOM_MAX = 5;
const ZOOM_SPEED = 0.001;

const COLORS = {
    wall: { fill: '#64748b', stroke: '#334155', selected: '#3b82f6' },
    rack: { fill: '#f59e0b', stroke: '#d97706', selected: '#3b82f6' },
    rotationHandle: '#ef4444',
    selectionOutline: '#3b82f6',
    background: '#f1f5f9',
    grid: '#e2e8f0',
    origin: '#94a3b8',
};

type DragMode = 'none' | 'move' | 'rotate' | 'pan';

export class CanvasManager {
    private canvas: HTMLCanvasElement;
    private ctx: CanvasRenderingContext2D;
    private shapes: Shape[] = [];
    private selectedShape: Shape | null = null;

    // Caméra / viewport
    private camOffset: Vector2 = new Vector2(0, 0); // décalage en pixels écran
    private camZoom: number = 1;

    private dragMode: DragMode = 'none';
    private activePointerId: number | null = null;
    private dragOffset: Vector2 = new Vector2(0, 0);
    private dragStartAngle: number = 0;
    private shapeStartRotation: number = 0;
    private panStart: Vector2 = new Vector2(0, 0);
    private camOffsetStart: Vector2 = new Vector2(0, 0);

    public onSelectionChange: ((shape: Shape | null) => void) | null = null;

    constructor(canvas: HTMLCanvasElement) {
        this.canvas = canvas;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas 2D context not available');
        this.ctx = ctx;

        this.setupPointerEvents();
        this.setupResizeObserver();
    }

    // --- Conversions screen ↔ world ---

    /** Convertit un point écran (pixel canvas) en coordonnées world */
    private screenToWorld(screen: Vector2): Vector2 {
        return new Vector2(
            (screen.x - this.camOffset.x) / this.camZoom,
            (screen.y - this.camOffset.y) / this.camZoom,
        );
    }

    /** Convertit un point world en coordonnées écran */
    private worldToScreen(world: Vector2): Vector2 {
        return new Vector2(
            world.x * this.camZoom + this.camOffset.x,
            world.y * this.camZoom + this.camOffset.y,
        );
    }

    // --- Gestion du canvas ---

    private setupResizeObserver(): void {
        const parent = this.canvas.parentElement;
        if (!parent) return;

        // Centrer la caméra au premier affichage
        let initialized = false;

        const observer = new ResizeObserver(() => {
            this.canvas.width = parent.clientWidth;
            this.canvas.height = parent.clientHeight;
            if (!initialized) {
                this.camOffset = new Vector2(this.canvas.width / 2, this.canvas.height / 2);
                initialized = true;
            }
            this.render();
        });
        observer.observe(parent);
    }

    // --- API publique ---

    addShape(shape: Shape): void {
        this.shapes.push(shape);
        this.render();
    }

    removeShape(id: string): void {
        this.shapes = this.shapes.filter(s => s.id !== id);
        if (this.selectedShape?.id === id) {
            this.selectedShape = null;
            this.onSelectionChange?.(null);
        }
        this.render();
    }

    removeSelected(): void {
        if (this.selectedShape) {
            this.removeShape(this.selectedShape.id);
        }
    }

    getSelectedShape(): Shape | null {
        return this.selectedShape;
    }

    getShapes(): Shape[] {
        return this.shapes;
    }

    updateSelectedShape(x: number, y: number, largeur: number, longueur: number, rotation: number): void {
        if (!this.selectedShape) return;
        this.selectedShape.position.x = x;
        this.selectedShape.position.y = y;
        this.selectedShape.largeur = Math.max(10, largeur);
        this.selectedShape.longueur = Math.max(10, longueur);
        this.selectedShape.rotation = ((rotation % 360) + 360) % 360;
        this.render();
    }

    /** Duplique le shape sélectionné avec un offset, sélectionne la copie */
    duplicateSelected(newId: string, offsetX: number = 20, offsetY: number = 20): Shape | null {
        if (!this.selectedShape) return null;
        const src = this.selectedShape;

        const clone = new Shape(
            newId,
            src.type,
            new Vector2(src.position.x + offsetX, src.position.y + offsetY),
            src.largeur,
            src.longueur,
            src.rotation,
        );
        // Copier les propriétés spécifiques si Wall
        if ('epaisseur' in src) {
            (clone as any).epaisseur = (src as any).epaisseur;
        }

        this.shapes.push(clone);
        this.selectedShape = clone;
        this.onSelectionChange?.(clone);
        this.render();
        return clone;
    }

    serialize(): Record<string, unknown>[] {
        return this.shapes.map(s => s.serialize());
    }

    // --- Pointer Events ---

    private setupPointerEvents(): void {
        this.canvas.addEventListener('pointerdown', (e) => this.onPointerDown(e));
        this.canvas.addEventListener('pointermove', (e) => this.onPointerMove(e));
        this.canvas.addEventListener('pointerup', (e) => this.onPointerUp(e));
        this.canvas.addEventListener('pointercancel', (e) => this.onPointerUp(e));
        this.canvas.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
        this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    private getScreenPoint(e: PointerEvent): Vector2 {
        const rect = this.canvas.getBoundingClientRect();
        return new Vector2(e.clientX - rect.left, e.clientY - rect.top);
    }

    private onPointerDown(e: PointerEvent): void {
        if (this.activePointerId !== null) return;

        // Middle-click (1) ou right-click (2) → pan
        if (e.button === 1 || e.button === 2) {
            this.activePointerId = e.pointerId;
            this.canvas.setPointerCapture(e.pointerId);
            this.dragMode = 'pan';
            this.panStart = this.getScreenPoint(e);
            this.camOffsetStart = this.camOffset.clone();
            return;
        }

        if (e.button !== 0) return;

        this.activePointerId = e.pointerId;
        this.canvas.setPointerCapture(e.pointerId);

        const screenPoint = this.getScreenPoint(e);
        const worldPoint = this.screenToWorld(screenPoint);

        // Handle de rotation (hit-test en world)
        if (this.selectedShape && this.isOnRotationHandle(worldPoint, this.selectedShape)) {
            this.dragMode = 'rotate';
            this.dragStartAngle = Math.atan2(
                worldPoint.y - this.selectedShape.position.y,
                worldPoint.x - this.selectedShape.position.x,
            );
            this.shapeStartRotation = this.selectedShape.rotation;
            return;
        }

        // Hit-test shapes en world
        let hitShape: Shape | null = null;
        for (let i = this.shapes.length - 1; i >= 0; i--) {
            if (this.shapes[i].containsPoint(worldPoint.x, worldPoint.y)) {
                hitShape = this.shapes[i];
                break;
            }
        }

        if (hitShape) {
            this.selectedShape = hitShape;
            this.dragMode = 'move';
            this.dragOffset = worldPoint.subtract(hitShape.position);
            this.onSelectionChange?.(hitShape);
        } else {
            // Clic dans le vide → pan
            this.selectedShape = null;
            this.dragMode = 'pan';
            this.panStart = screenPoint;
            this.camOffsetStart = this.camOffset.clone();
            this.onSelectionChange?.(null);
        }

        this.render();
    }

    private onPointerMove(e: PointerEvent): void {
        if (e.pointerId !== this.activePointerId) return;
        if (this.dragMode === 'none') return;

        const screenPoint = this.getScreenPoint(e);

        if (this.dragMode === 'pan') {
            const delta = screenPoint.subtract(this.panStart);
            this.camOffset = this.camOffsetStart.add(delta);
            this.render();
            return;
        }

        if (!this.selectedShape) return;
        const worldPoint = this.screenToWorld(screenPoint);

        if (this.dragMode === 'move') {
            this.selectedShape.position = worldPoint.subtract(this.dragOffset);
        }

        if (this.dragMode === 'rotate') {
            const currentAngle = Math.atan2(
                worldPoint.y - this.selectedShape.position.y,
                worldPoint.x - this.selectedShape.position.x,
            );
            const deltaAngle = ((currentAngle - this.dragStartAngle) * 180) / Math.PI;
            let newRotation = this.shapeStartRotation + deltaAngle;
            newRotation = Math.round(newRotation / 90) * 90;
            newRotation = ((newRotation % 360) + 360) % 360;
            this.selectedShape.rotation = newRotation;
        }

        this.render();
    }

    private onPointerUp(e: PointerEvent): void {
        if (e.pointerId !== this.activePointerId) return;
        if (this.dragMode !== 'none' && this.dragMode !== 'pan' && this.selectedShape) {
            this.onSelectionChange?.(this.selectedShape);
        }
        this.activePointerId = null;
        this.dragMode = 'none';
    }

    // --- Zoom (molette) ---

    private onWheel(e: WheelEvent): void {
        e.preventDefault();

        const rect = this.canvas.getBoundingClientRect();
        const screenPoint = new Vector2(e.clientX - rect.left, e.clientY - rect.top);

        // Point world sous le curseur avant zoom
        const worldBefore = this.screenToWorld(screenPoint);

        // Appliquer le zoom
        const zoomDelta = -e.deltaY * ZOOM_SPEED;
        this.camZoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, this.camZoom * (1 + zoomDelta)));

        // Recalculer l'offset pour garder le point world sous le curseur
        this.camOffset = new Vector2(
            screenPoint.x - worldBefore.x * this.camZoom,
            screenPoint.y - worldBefore.y * this.camZoom,
        );

        this.render();
    }

    // --- Hit-test du handle de rotation (en world) ---

    private getRotationHandlePosition(shape: Shape): Vector2 {
        const rad = (shape.rotation * Math.PI) / 180;
        const dist = shape.longueur / 2 + ROTATION_HANDLE_OFFSET;
        return new Vector2(
            shape.position.x + Math.cos(rad) * dist,
            shape.position.y + Math.sin(rad) * dist,
        );
    }

    private isOnRotationHandle(worldPoint: Vector2, shape: Shape): boolean {
        const handle = this.getRotationHandlePosition(shape);
        const dx = worldPoint.x - handle.x;
        const dy = worldPoint.y - handle.y;
        // Rayon de hit ajusté par le zoom (pour rester cliquable même dézoomé)
        const hitRadius = HANDLE_HIT_RADIUS / this.camZoom;
        return (dx * dx + dy * dy) <= hitRadius * hitRadius;
    }

    // --- Rendu ---

    render(): void {
        const { ctx, canvas } = this;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Fond
        ctx.fillStyle = COLORS.background;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Appliquer la transformation caméra
        ctx.save();
        ctx.translate(this.camOffset.x, this.camOffset.y);
        ctx.scale(this.camZoom, this.camZoom);

        this.drawGrid();
        this.drawOrigin();

        for (const shape of this.shapes) {
            this.drawShape(shape, shape === this.selectedShape);
        }

        if (this.selectedShape) {
            this.drawRotationHandle(this.selectedShape);
        }

        ctx.restore();
    }

    private drawGrid(): void {
        const { ctx } = this;
        const step = 50;

        // Calculer les limites visibles en world
        const topLeft = this.screenToWorld(new Vector2(0, 0));
        const bottomRight = this.screenToWorld(new Vector2(this.canvas.width, this.canvas.height));

        const startX = Math.floor(topLeft.x / step) * step;
        const endX = Math.ceil(bottomRight.x / step) * step;
        const startY = Math.floor(topLeft.y / step) * step;
        const endY = Math.ceil(bottomRight.y / step) * step;

        ctx.strokeStyle = COLORS.grid;
        ctx.lineWidth = 1 / this.camZoom;

        for (let x = startX; x <= endX; x += step) {
            ctx.beginPath();
            ctx.moveTo(x, startY);
            ctx.lineTo(x, endY);
            ctx.stroke();
        }
        for (let y = startY; y <= endY; y += step) {
            ctx.beginPath();
            ctx.moveTo(startX, y);
            ctx.lineTo(endX, y);
            ctx.stroke();
        }
    }

    private drawOrigin(): void {
        const { ctx } = this;
        const size = 20;

        ctx.lineWidth = 2 / this.camZoom;

        // Axe X (rouge)
        ctx.beginPath();
        ctx.strokeStyle = '#ef4444';
        ctx.moveTo(0, 0);
        ctx.lineTo(size, 0);
        ctx.stroke();

        // Axe Y (vert)
        ctx.beginPath();
        ctx.strokeStyle = '#22c55e';
        ctx.moveTo(0, 0);
        ctx.lineTo(0, size);
        ctx.stroke();

        // Point central
        ctx.beginPath();
        ctx.arc(0, 0, 3 / this.camZoom, 0, Math.PI * 2);
        ctx.fillStyle = COLORS.origin;
        ctx.fill();
    }

    private drawShape(shape: Shape, isSelected: boolean): void {
        const { ctx } = this;
        const colors = COLORS[shape.type];

        ctx.save();
        ctx.translate(shape.position.x, shape.position.y);
        ctx.rotate((shape.rotation * Math.PI) / 180);

        ctx.fillStyle = colors.fill;
        ctx.fillRect(-shape.largeur / 2, -shape.longueur / 2, shape.largeur, shape.longueur);

        ctx.strokeStyle = isSelected ? COLORS.selectionOutline : colors.stroke;
        ctx.lineWidth = (isSelected ? 3 : 1) / this.camZoom;
        ctx.strokeRect(-shape.largeur / 2, -shape.longueur / 2, shape.largeur, shape.longueur);

        // Label : orienté dans le sens le plus long, masqué si pas assez de place
        const label = shape.type === 'wall' ? 'Mur' : 'Rack';
        const maxDim = Math.max(shape.largeur, shape.longueur);
        const minDim = Math.min(shape.largeur, shape.longueur);
        const fontSize = Math.min(minDim * 0.7, maxDim * 0.25, 14);

        if (fontSize >= 6) {
            ctx.save();
            // Pivoter le texte de 90° si le shape est plus haut que large
            if (shape.longueur > shape.largeur) {
                ctx.rotate(-Math.PI / 2);
            }
            ctx.fillStyle = '#ffffff';
            ctx.font = `${fontSize}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, 0, 0);
            ctx.restore();
        }

        ctx.restore();
    }

    private drawRotationHandle(shape: Shape): void {
        const { ctx } = this;
        const handlePos = this.getRotationHandlePosition(shape);
        const handleRadius = ROTATION_HANDLE_RADIUS / this.camZoom;

        ctx.beginPath();
        ctx.strokeStyle = COLORS.selectionOutline;
        ctx.lineWidth = 2 / this.camZoom;
        ctx.setLineDash([4 / this.camZoom, 4 / this.camZoom]);
        ctx.moveTo(shape.position.x, shape.position.y);
        ctx.lineTo(handlePos.x, handlePos.y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.beginPath();
        ctx.arc(handlePos.x, handlePos.y, handleRadius, 0, Math.PI * 2);
        ctx.fillStyle = COLORS.rotationHandle;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2 / this.camZoom;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        const fontSize = Math.max(10, 14 / this.camZoom);
        ctx.font = `${fontSize}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('↻', handlePos.x, handlePos.y);
    }
}
