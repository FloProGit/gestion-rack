export class Vector2 {
    constructor(public x: number, public y: number) {}

    add(other: Vector2): Vector2 {
        return new Vector2(this.x + other.x, this.y + other.y);
    }

    subtract(other: Vector2): Vector2 {
        return new Vector2(this.x - other.x, this.y - other.y);
    }

    clone(): Vector2 {
        return new Vector2(this.x, this.y);
    }
}
