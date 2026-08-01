import { Vector2 } from './Vector2';

export type ShapeType = 'wall' | 'rack';

export class Shape {
    constructor(
        public id: string,
        public type: ShapeType,
        public position: Vector2,
        public largeur: number,
        public longueur: number,
        public rotation: number = 0, // en degrés, snap 90°
    ) {}

    /** Retourne les 4 coins du rectangle transformé (rotation appliquée) */
    getCorners(): Vector2[] {
        const hw = this.largeur / 2;
        const hl = this.longueur / 2;
        const rad = (this.rotation * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);

        const corners = [
            new Vector2(-hw, -hl),
            new Vector2(hw, -hl),
            new Vector2(hw, hl),
            new Vector2(-hw, hl),
        ];

        return corners.map(c => new Vector2(
            this.position.x + c.x * cos - c.y * sin,
            this.position.y + c.x * sin + c.y * cos,
        ));
    }

    /** Hit-test : le point (px, py) est-il dans le rectangle (en coordonnées locales) ? */
    containsPoint(px: number, py: number): boolean {
        // Transformer le point dans le repère local du shape
        const dx = px - this.position.x;
        const dy = py - this.position.y;
        const rad = (-this.rotation * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const localX = dx * cos - dy * sin;
        const localY = dx * sin + dy * cos;

        return (
            Math.abs(localX) <= this.largeur / 2 &&
            Math.abs(localY) <= this.longueur / 2
        );
    }

    /** Sérialise pour un futur envoi backend */
    serialize(): Record<string, unknown> {
        return {
            id: this.id,
            type: this.type,
            x: this.position.x,
            y: this.position.y,
            largeur: this.largeur,
            longueur: this.longueur,
            rotation: this.rotation,
        };
    }
}
