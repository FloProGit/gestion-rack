import { Vector2 } from './Vector2';
import { Shape } from './Shape';

export class Rack extends Shape {
    constructor(
        id: string,
        position: Vector2,
        largeur: number,
        longueur: number,
        rotation: number = 0,
    ) {
        super(id, 'rack', position, largeur, longueur, rotation);
    }
}
