export interface wxPoint {
    x: number;
    y: number;
}

export interface wxSize {
    width: number;
    height: number;
}

/** A missing position is chosen by wxWidgets. */
export type PointLike = readonly [x: number, y: number] | Readonly<wxPoint> | null;

/** A missing size is chosen by wxWidgets. */
export type SizeLike = readonly [width: number, height: number] | Readonly<wxSize> | null;

/** A CSS colour: 'red', '#ff0000', 'rgba(255, 0, 0, 0.5)'... */
export type Colour = string;
