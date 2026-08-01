import { Vector2 } from '../models/Vector2';
import { Shape } from '../models/Shape';

const ROTATION_HANDLE_OFFSET = 30; // distance du handle de rotation par rapport au bord
const ROTATION_HANDLE_RADIUS = 12; // rayon du handle (>= 44px zone de tap avec le hit-test élargi)
const HANDLE_HIT_RADIUS = 22;      // zone de tap effective (44px diamètre)

const COLORS = {
    wall: { fill: '#64748b', stroke: '#334155', selected: '#3b82f6' },
    rack: { fill: '#f59e0b', stroke: '#d97706', selected: '#3b82f6' },
    rotationHandle: '#ef4444',
    selectionOutline: '#3b82f6',
    background: '#f1f5f9',
    grid: '#e2e8f0',
};

type DragMode = 'none' | 'move' | 'rotate';

export class CanvasManager {
    private canvas: HTMLCanvasElement;
    private ctx: CanvasRenderingContext2D;
    private shapes: Shape[] = [];
    private selectedShape: Shape | null = null;

    private dragMode: DragMode = 'none';
    private activePointerId: number | null = null;
    private dragOffset: Vector2 = new Vector2(0, 0);
    private dragStartAngle: number = 0;
    private shapeStartRotation: number = 0;

    // Callback pour notifier Alpine de la sélection
    public onSelectionChange: ((shape: Shape | null) => void) | null = null;

    constructor(canvas: HTMLCanvasElement) {
        this.canvas = canvas;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas 2D context not available');
        this.ctx = ctx;

        this.setupPointerEvents();
        this.setupResizeObserver();
    }

    // --- Gestion du canvas ---

    private setupResizeObserver(): void {
        const parent = this.canvas.parentElement;
        if (!parent) return;

        const observer = new ResizeObserver(() => {
            this.canvas.width = parent.clientWidth;
            this.canvas.height = parent.clientHeight;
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

    serialize(): Record<string, unknown>[] {
        return this.shapes.map(s => s.serialize());
    }

    // --- Pointer Events ---

    private setupPointerEvents(): void {
        this.canvas.addEventListener('pointerdown', (e) => this.onPointerDown(e));
        this.canvas.addEventListener('pointermove', (e) => this.onPointerMove(e));
        this.canvas.addEventListener('pointerup', (e) => this.onPointerUp(e));
        this.canvas.addEventListener('pointercancel', (e) => this.onPointerUp(e));
        this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    private getCanvasPoint(e: PointerEvent): Vector2 {
        const rect = this.canvas.getBoundingClientRect();
        return new Vector2(e.clientX - rect.left, e.clientY - rect.top);
    }

    private onPointerDown(e: PointerEvent): void {
        // Ignorer les pointers secondaires (multi-touch safety)
        if (this.activePointerId !== null) return;

        // Seulement bouton gauche (ou touch)
        if (e.button !== 0) return;

        this.activePointerId = e.pointerId;
        this.canvas.setPointerCapture(e.pointerId);

        const point = this.getCanvasPoint(e);

        // Vérifier d'abord si on touche le handle de rotation du shape sélectionné
        if (this.selectedShape && this.isOnRotationHandle(point, this.selectedShape)) {
            this.dragMode = 'rotate';
            this.dragStartAngle = Math.atan2(
                point.y - this.selectedShape.position.y,
                point.x - this.selectedShape.position.x,
            );
            this.shapeStartRotation = this.selectedShape.rotation;
            return;
        }

        // Chercher un shape sous le pointer (du dessus vers le dessous)
        let hitShape: Shape | null = null;
        for (let i = this.shapes.length - 1; i >= 0; i--) {
            if (this.shapes[i].containsPoint(point.x, point.y)) {
                hitShape = this.shapes[i];
                break;
            }
        }

        if (hitShape) {
            this.selectedShape = hitShape;
            this.dragMode = 'move';
            this.dragOffset = point.subtract(hitShape.position);
            this.onSelectionChange?.(hitShape);
        } else {
            this.selectedShape = null;
            this.dragMode = 'none';
            this.onSelectionChange?.(null);
        }

        this.render();
    }

    private onPointerMove(e: PointerEvent): void {
        if (e.pointerId !== this.activePointerId) return;
        if (this.dragMode === 'none' || !this.selectedShape) return;

        const point = this.getCanvasPoint(e);

        if (this.dragMode === 'move') {
            const newPos = point.subtract(this.dragOffset);
            this.selectedShape.position = newPos;
        }

        if (this.dragMode === 'rotate') {
            const currentAngle = Math.atan2(
                point.y - this.selectedShape.position.y,
                point.x - this.selectedShape.position.x,
            );
            const deltaAngle = ((currentAngle - this.dragStartAngle) * 180) / Math.PI;
            let newRotation = this.shapeStartRotation + deltaAngle;

            // Snap à 90°
            newRotation = Math.round(newRotation / 90) * 90;
            // Normaliser 0-359
            newRotation = ((newRotation % 360) + 360) % 360;

            this.selectedShape.rotation = newRotation;
        }

        this.render();
    }

    private onPointerUp(e: PointerEvent): void {
        if (e.pointerId !== this.activePointerId) return;
        // Resynchroniser le panneau après un drag (position/rotation ont pu changer)
        if (this.dragMode !== 'none' && this.selectedShape) {
            this.onSelectionChange?.(this.selectedShape);
        }
        this.activePointerId = null;
        this.dragMode = 'none';
    }

    // --- Hit-test du handle de rotation ---

    private getRotationHandlePosition(shape: Shape): Vector2 {
        const rad = (shape.rotation * Math.PI) / 180;
        const dist = shape.longueur / 2 + ROTATION_HANDLE_OFFSET;
        return new Vector2(
            shape.position.x + Math.cos(rad) * dist,
            shape.position.y + Math.sin(rad) * dist,
        );
    }

    private isOnRotationHandle(point: Vector2, shape: Shape): boolean {
        const handle = this.getRotationHandlePosition(shape);
        const dx = point.x - handle.x;
        const dy = point.y - handle.y;
        return (dx * dx + dy * dy) <= HANDLE_HIT_RADIUS * HANDLE_HIT_RADIUS;
    }

    // --- Rendu ---

    render(): void {
        const { ctx, canvas } = this;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Fond
        ctx.fillStyle = COLORS.background;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Grille
        this.drawGrid();

        // Shapes
        for (const shape of this.shapes) {
            this.drawShape(shape, shape === this.selectedShape);
        }

        // Handle de rotation pour le sélectionné
        if (this.selectedShape) {
            this.drawRotationHandle(this.selectedShape);
        }
    }

    private drawGrid(): void {
        const { ctx, canvas } = this;
        const step = 50;
        ctx.strokeStyle = COLORS.grid;
        ctx.lineWidth = 1;

        for (let x = 0; x <= canvas.width; x += step) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, canvas.height);
            ctx.stroke();
        }
        for (let y = 0; y <= canvas.height; y += step) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(canvas.width, y);
            ctx.stroke();
        }
    }

    private drawShape(shape: Shape, isSelected: boolean): void {
        const { ctx } = this;
        const colors = COLORS[shape.type];

        ctx.save();
        ctx.translate(shape.position.x, shape.position.y);
        ctx.rotate((shape.rotation * Math.PI) / 180);

        // Rectangle
        ctx.fillStyle = colors.fill;
        ctx.fillRect(-shape.largeur / 2, -shape.longueur / 2, shape.largeur, shape.longueur);

        // Contour
        ctx.strokeStyle = isSelected ? COLORS.selectionOutline : colors.stroke;
        ctx.lineWidth = isSelected ? 3 : 1;
        ctx.strokeRect(-shape.largeur / 2, -shape.longueur / 2, shape.largeur, shape.longueur);

        // Label
        ctx.fillStyle = '#ffffff';
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(shape.type === 'wall' ? 'Mur' : 'Rack', 0, 0);

        ctx.restore();
    }

    private drawRotationHandle(shape: Shape): void {
        const { ctx } = this;
        const handlePos = this.getRotationHandlePosition(shape);

        // Ligne du centre au handle
        ctx.beginPath();
        ctx.strokeStyle = COLORS.selectionOutline;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.moveTo(shape.position.x, shape.position.y);
        ctx.lineTo(handlePos.x, handlePos.y);
        ctx.stroke();
        ctx.setLineDash([]);

        // Cercle du handle
        ctx.beginPath();
        ctx.arc(handlePos.x, handlePos.y, ROTATION_HANDLE_RADIUS, 0, Math.PI * 2);
        ctx.fillStyle = COLORS.rotationHandle;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Icône rotation (flèche circulaire simplifiée)
        ctx.fillStyle = '#ffffff';
        ctx.font = '14px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('↻', handlePos.x, handlePos.y);
    }
}
