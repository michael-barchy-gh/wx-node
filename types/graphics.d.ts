import type { Colour, PointLike, SizeLike, wxSize } from './geometry';
import { wxObject, wxWindow } from './windows';

export class wxFont extends wxObject {
    /** Takes wxFONTFAMILY_ and wxFONTSTYLE_ constants, and a weight from 1 to 1000. */
    constructor(
        pointSize: number,
        family?: number | null,
        style?: number | null,
        weight?: number | null,
        underlined?: boolean | null,
        faceName?: string,
    );
    /** Makes the fonts of a file available to the application. */
    static AddPrivateFont(path: string): boolean;
    GetPointSize(): number;
    GetFamily(): number;
    GetStyle(): number;
    GetWeight(): number;
    GetUnderlined(): boolean;
    GetFaceName(): string;
}

export class wxBitmap extends wxObject {
    /** Loads an image from a file path, or from the content of a file. */
    constructor(source: string | Uint8Array);
    static FromSVG(svg: string, size: NonNullable<SizeLike>): wxBitmap;
    GetSize(): wxSize;
}

export class wxPen extends wxObject {
    private readonly pen;
    /** Takes a wxPENSTYLE_ constant. */
    constructor(colour: Colour, width?: number, style?: number);
}

export class wxBrush extends wxObject {
    private readonly brush;
    constructor(colour: Colour);
}

/** Made by wxGraphicsContext. */
export class wxGraphicsBrush extends wxObject {
    private readonly graphicsBrush;
    private constructor();
}

/** Made by wxGraphicsContext. The angles are in radians. */
export class wxGraphicsPath extends wxObject {
    private constructor();
    MoveToPoint(x: number, y: number): void;
    AddLineToPoint(x: number, y: number): void;
    AddCurveToPoint(
        controlX1: number,
        controlY1: number,
        controlX2: number,
        controlY2: number,
        x: number,
        y: number,
    ): void;
    AddArc(x: number, y: number, radius: number, startAngle: number, endAngle: number, clockwise?: boolean): void;
    AddRectangle(x: number, y: number, width: number, height: number): void;
    AddRoundedRectangle(x: number, y: number, width: number, height: number, radius: number): void;
    AddCircle(x: number, y: number, radius: number): void;
    CloseSubpath(): void;
}

export class wxDC extends wxObject {
    protected constructor(...args: never[]);
    /** Sets the brush used by Clear(). */
    SetBackground(brush: wxBrush): void;
    Clear(): void;
    GetSize(): wxSize;
    GetPixel(point: PointLike): Colour;
}

/** Paints a window. Only in its wxEVT_PAINT handler, and usable until the handler returns. */
export class wxPaintDC extends wxDC {
    constructor(window: wxWindow);
}

/** Like wxPaintDC, without flicker. Needs SetBackgroundStyle(wxBG_STYLE_PAINT). */
export class wxAutoBufferedPaintDC extends wxPaintDC {}

/** Colours and offsets from 0 to 1: [['red', 0], ['blue', 1]]. */
export type GradientStops = readonly (readonly [colour: Colour, offset: number])[];

/** The angles are in radians. */
export class wxGraphicsContext extends wxObject {
    private constructor();
    /** Usable as long as the wxDC. */
    static Create(dc: wxDC): wxGraphicsContext;
    /** Ends the drawing now, instead of with the handler: the wxDC then has the result. */
    Destroy(): void;
    /** Takes null for none. */
    SetPen(pen: wxPen | null): void;
    /** Takes null for none. */
    SetBrush(brush: wxBrush | wxGraphicsBrush | null): void;
    CreateLinearGradientBrush(x1: number, y1: number, x2: number, y2: number, stops: GradientStops): wxGraphicsBrush;
    CreateRadialGradientBrush(
        startX: number,
        startY: number,
        endX: number,
        endY: number,
        radius: number,
        stops: GradientStops,
    ): wxGraphicsBrush;
    StrokeLine(x1: number, y1: number, x2: number, y2: number): void;
    DrawRectangle(x: number, y: number, width: number, height: number): void;
    DrawRoundedRectangle(x: number, y: number, width: number, height: number, radius: number): void;
    DrawEllipse(x: number, y: number, width: number, height: number): void;
    DrawBitmap(bitmap: wxBitmap, x: number, y: number, width: number, height: number): void;
    SetFont(font: wxFont, colour: Colour): void;
    /** Needs SetFont(). */
    DrawText(text: string, x: number, y: number, angle?: number): void;
    /** Needs SetFont(). */
    GetTextExtent(text: string): wxSize;
    CreatePath(): wxGraphicsPath;
    StrokePath(path: wxGraphicsPath): void;
    FillPath(path: wxGraphicsPath): void;
    /** Fills, then strokes. */
    DrawPath(path: wxGraphicsPath): void;
    PushState(): void;
    PopState(): void;
    /** What follows is drawn with this opacity, from 0 to 1, until EndLayer(). */
    BeginLayer(opacity: number): void;
    EndLayer(): void;
    Clip(x: number, y: number, width: number, height: number): void;
    ResetClip(): void;
    Translate(x: number, y: number): void;
    Scale(x: number, y: number): void;
    Rotate(angle: number): void;
    Flush(): void;
}
