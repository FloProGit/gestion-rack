import { CanvasManager } from './editor/CanvasManager';
import { Vector2 } from './models/Vector2';
import { Shape } from './models/Shape';
import { Wall } from './models/Wall';
import { Rack } from './models/Rack';

// Compteur pour générer des IDs uniques par session
let idCounter = 0;
function nextId(prefix: string): string {
    return `${prefix}_${++idCounter}`;
}

// Clipboard interne (copie du shape sérialisé)
let clipboard: ReturnType<Shape['serialize']> | null = null;

// Expose le composant Alpine pour l'éditeur
document.addEventListener('alpine:init', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const Alpine = (window as any).Alpine;

    Alpine.data('roomEditor', () => {
        let manager: CanvasManager | null = null;

        // Ratio : nombre de pixels world par mètre
        const PX_PER_METER = 100;

        return {
            hasSelection: false,
            selectedType: '',
            selectedX: 0,
            selectedY: 0,
            selectedLargeur: 0,
            selectedLongueur: 0,
            selectedRotation: 0,
            unit: 'm' as 'm' | 'px', // unité affichée dans le panneau

            /** Convertit une valeur world (px) vers l'unité d'affichage */
            toDisplay(worldValue: number): number {
                if (this.unit === 'm') {
                    return Math.round((worldValue / PX_PER_METER) * 100) / 100;
                }
                return Math.round(worldValue);
            },

            /** Convertit une valeur saisie (unité affichée) vers world (px) */
            toWorld(displayValue: number): number {
                if (this.unit === 'm') {
                    return displayValue * PX_PER_METER;
                }
                return displayValue;
            },

            /** Suffixe d'unité pour les labels */
            get unitLabel(): string {
                return this.unit === 'm' ? 'm' : 'px';
            },

            /** Step pour les inputs numériques selon l'unité */
            get inputStep(): number {
                return this.unit === 'm' ? 0.1 : 10;
            },

            syncFromShape(shape: { position: { x: number; y: number }; largeur: number; longueur: number; rotation: number } | null) {
                this.hasSelection = shape !== null;
                this.selectedType = (shape as any)?.type ?? '';
                this.selectedX = this.toDisplay(shape?.position.x ?? 0);
                this.selectedY = this.toDisplay(shape?.position.y ?? 0);
                this.selectedLargeur = this.toDisplay(shape?.largeur ?? 0);
                this.selectedLongueur = this.toDisplay(shape?.longueur ?? 0);
                this.selectedRotation = shape?.rotation ?? 0;
            },

            init() {
                const canvas = (this as any).$refs.canvas as HTMLCanvasElement;
                manager = new CanvasManager(canvas);

                manager.onSelectionChange = (shape) => {
                    this.syncFromShape(shape);
                };

                document.addEventListener('keydown', (e) => this.handleKeydown(e));
            },

            toggleUnit() {
                this.unit = this.unit === 'm' ? 'px' : 'm';
                // Resynchroniser les valeurs affichées
                if (manager) {
                    const shape = manager.getSelectedShape();
                    if (shape) this.syncFromShape(shape);
                }
            },

            applyProperties() {
                if (!manager) return;
                manager.updateSelectedShape(
                    this.toWorld(this.selectedX),
                    this.toWorld(this.selectedY),
                    this.toWorld(this.selectedLargeur),
                    this.toWorld(this.selectedLongueur),
                    this.selectedRotation,
                );
            },

            addWall() {
                if (!manager) return;
                // Mur par défaut : 0.14m × 1.20m
                const wall = new Wall(
                    nextId('wall'),
                    new Vector2(0, 0),
                    14,  // largeur (épaisseur du mur) = 0.14m
                    120, // longueur = 1.20m
                    0,
                    14,
                );
                manager.addShape(wall);
            },

            addRack() {
                if (!manager) return;
                // Rack par défaut : 0.80m × 1.20m
                const rack = new Rack(
                    nextId('rack'),
                    new Vector2(0, 0),
                    80,  // largeur = 0.80m
                    120, // longueur = 1.20m
                    0,
                );
                manager.addShape(rack);
            },

            duplicateSelected() {
                if (!manager) return;
                const shape = manager.getSelectedShape();
                if (!shape) return;
                manager.duplicateSelected(nextId(shape.type));
            },

            copySelected() {
                if (!manager) return;
                const shape = manager.getSelectedShape();
                if (!shape) return;
                clipboard = shape.serialize();
            },

            paste() {
                if (!manager || !clipboard) return;
                const data = clipboard;
                const id = nextId(data.type as string);
                let shape: Shape;

                if (data.type === 'wall') {
                    shape = new Wall(
                        id,
                        new Vector2((data.x as number) + 20, (data.y as number) + 20),
                        data.largeur as number,
                        data.longueur as number,
                        data.rotation as number,
                        (data.epaisseur as number) ?? 14,
                    );
                } else {
                    shape = new Rack(
                        id,
                        new Vector2((data.x as number) + 20, (data.y as number) + 20),
                        data.largeur as number,
                        data.longueur as number,
                        data.rotation as number,
                    );
                }

                manager.addShape(shape);
                // Sélectionner le collé — on utilise updateSelectedShape pour déclencher la sélection
                // Accès direct au shape via la liste
                (manager as any).selectedShape = shape;
                (manager as any).onSelectionChange?.(shape);
                (manager as any).render();
            },

            removeSelected() {
                manager?.removeSelected();
            },

            handleKeydown(e: KeyboardEvent) {
                // Ignorer si on est dans un input
                if ((e.target as HTMLElement).tagName === 'INPUT') return;

                if ((e.ctrlKey || e.metaKey) && e.key === 'd') {
                    e.preventDefault();
                    this.duplicateSelected();
                }
                if ((e.ctrlKey || e.metaKey) && e.key === 'c') {
                    e.preventDefault();
                    this.copySelected();
                }
                if ((e.ctrlKey || e.metaKey) && e.key === 'v') {
                    e.preventDefault();
                    this.paste();
                }
                if (e.key === 'Delete' || e.key === 'Backspace') {
                    if (this.hasSelection) {
                        e.preventDefault();
                        this.removeSelected();
                    }
                }
            },
        };
    });
});
