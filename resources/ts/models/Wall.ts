import { Vector2 } from './Vector2';
import { Shape } from './Shape';

export class Wall extends Shape {
    public epaisseur: number; // épaisseur visuelle du mur en px

    constructor(
        id: string,
        position: Vector2,
        largeur: number,
        longueur: number,
        rotation: number = 0,
        epaisseur: number = 10,
    ) {
        super(id, 'wall', position, largeur, longueur, rotation);
        this.epaisseur = epaisseur;
    }

    override serialize(): Record<string, unknown> {
        return {
            ...super.serialize(),
            epaisseur: this.epaisseur,
        };
    }
}
