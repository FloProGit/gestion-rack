import { CanvasManager } from './editor/CanvasManager';
import { Vector2 } from './models/Vector2';
import { Wall } from './models/Wall';
import { Rack } from './models/Rack';

// Compteur pour générer des IDs uniques par session
let idCounter = 0;
function nextId(prefix: string): string {
    return `${prefix}_${++idCounter}`;
}

// Expose le composant Alpine pour l'éditeur
document.addEventListener('alpine:init', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const Alpine = (window as any).Alpine;

    Alpine.data('roomEditor', () => {
        let manager: CanvasManager | null = null;

        return {
            hasSelection: false,
            selectedType: '',
            selectedX: 0,
            selectedY: 0,
            selectedLargeur: 0,
            selectedLongueur: 0,
            selectedRotation: 0,

            init() {
                const canvas = (this as any).$refs.canvas as HTMLCanvasElement;
                manager = new CanvasManager(canvas);

                manager.onSelectionChange = (shape) => {
                    this.hasSelection = shape !== null;
                    this.selectedType = shape?.type ?? '';
                    this.selectedX = Math.round(shape?.position.x ?? 0);
                    this.selectedY = Math.round(shape?.position.y ?? 0);
                    this.selectedLargeur = shape?.largeur ?? 0;
                    this.selectedLongueur = shape?.longueur ?? 0;
                    this.selectedRotation = shape?.rotation ?? 0;
                };
            },

            applyProperties() {
                if (!manager) return;
                manager.updateSelectedShape(
                    this.selectedX,
                    this.selectedY,
                    this.selectedLargeur,
                    this.selectedLongueur,
                    this.selectedRotation,
                );
            },

            addWall() {
                if (!manager) return;
                const canvas = manager['canvas'] as HTMLCanvasElement;
                const wall = new Wall(
                    nextId('wall'),
                    new Vector2(canvas.width / 2, canvas.height / 2),
                    120, // largeur
                    14,  // longueur (épaisseur visuelle du mur)
                    0,
                    14,
                );
                manager.addShape(wall);
            },

            addRack() {
                if (!manager) return;
                const canvas = manager['canvas'] as HTMLCanvasElement;
                const rack = new Rack(
                    nextId('rack'),
                    new Vector2(canvas.width / 2, canvas.height / 2),
                    80,  // largeur
                    120, // longueur
                    0,
                );
                manager.addShape(rack);
            },

            removeSelected() {
                manager?.removeSelected();
            },
        };
    });
});
