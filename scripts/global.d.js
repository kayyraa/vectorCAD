const Canvas = document.querySelector(".Canvas");
const Ctx = Canvas.getContext("2d");
const Toolbar = document.querySelector(".Toolbar");
let ActiveTool;
let Strokes = [];
let UndoStack = [];
let RedoStack = [];
let GridSize = 10;
let SnapThreshold = 10;
let Thickness = 2;
let Color = "rgb(0, 0, 0)";
let Position0 = [0, 0];
let Position1 = [0, 0];
let IsDrawing = false;

Canvas.width = window.innerWidth;
Canvas.height = window.innerHeight;
Ctx.strokeStyle = Color;
Ctx.fillStyle = Color;
Ctx.lineCap = "round";

class Draw {
    constructor(Vectors = [], Style = {}) {
        this.Vectors = Vectors;
        this.Style = Style;
    }
    
    Rect(Options = { ShowSize: false }) {
        const Position = this.Vectors[0];
        const Size = this.Vectors[1];
        const Width = Size[0] - Position[0];
        const Height = Size[1] - Position[1];
    
        Ctx.lineWidth = this.Style.Thickness || 2;
        Ctx.strokeStyle = this.Style.Color || "rgb(0, 0, 0)";
        Ctx.fillStyle = this.Style.Fill || "rgba(0, 0, 0, 0)";
        Ctx.fillRect(Position[0], Position[1], Width, Height);
        Ctx.beginPath();
        Ctx.rect(Position[0], Position[1], Width, Height);
        Ctx.stroke();

        if (Options.ShowSize) {
            new Draw([[Position[0] + Size[0] / 2, Position[1] + Height]], { Text: "rgb(255, 255, 255)", Foreground: this.Style.Color }).Text(Width);
            new Draw([[Position[0] + Size[0], Position[1] + Height / 2]], { Text: "rgb(255, 255, 255)", Foreground: this.Style.Color }).Text(Height);
        }
    }

    Circle(Options = { ShowRadius: false, ShowDiameter: false, ShowLookVector: false, Segments: 360, Arc: 0, Rotation: 0 }) {
        const Position0 = this.Vectors[0];
        const Position1 = this.Vectors[1];

        const Dx = Position1[0] - Position0[0];
        const Dy = Position1[1] - Position0[1];

        const Radius = Math.hypot(Dx, Dy);

        const ArcSegments = Math.floor((Options.Arc / 360) * Options.Segments);
        const SkipStart = Math.floor((Options.Segments - ArcSegments) / 2);
        const SkipEnd = SkipStart + ArcSegments;

        const RotationRad = Options.Rotation * Math.PI / 180;

        let LastPx = Position0[0] + Math.cos(RotationRad) * Radius;
        let LastPy = Position0[1] + Math.sin(RotationRad) * Radius;

        for (let _ = 1; _ <= Options.Segments; _) {
            if (_ > SkipStart && _ <= SkipEnd) {
                const Px = Position0[0] + Math.cos(Math.PI * 2 * _ / Options.Segments + RotationRad) * Radius;
                const Py = Position0[1] + Math.sin(Math.PI * 2 * _ / Options.Segments + RotationRad) * Radius;
                LastPx = Px;
                LastPy = Py;
                _++;
                continue;
            }

            const Px = Position0[0] + Math.cos(Math.PI * 2 * _ / Options.Segments + RotationRad) * Radius;
            const Py = Position0[1] + Math.sin(Math.PI * 2 * _ / Options.Segments + RotationRad) * Radius;

            new Draw([[LastPx, LastPy], [Px, Py]], this.Style).Line();

            LastPx = Px;
            LastPy = Py;

            _++;
        }

        const Px = Position1[0] - Position0[0];
        const Py = Position1[1] - Position0[1];
        new Draw([[Position0[0], Position0[1]], [Position0[0] + Px, Position0[1] + Py]]).Line();

        if (Options.ShowRadius) {
            const AngleRad = Options.Rotation * Math.PI / 180;
            const Center = Position0;
            const Edge = [
                Center[0] + Math.cos(AngleRad) * Radius,
                Center[1] + Math.sin(AngleRad) * Radius
            ];
        
            new Draw([Center, Edge], this.Style).Line({ Arrows: [true, false] });
        }

        if (Options.ShowDiameter) {
            const AngleRad = Options.Rotation * Math.PI / 180;
            const Center = [Position0[0] - Radius, Position0[1]];
            const Edge = [
                Position0[0] + Math.cos(AngleRad) * Radius + 5,
                Center[1]
            ];
        
            new Draw([Center, Edge], this.Style).Line({ Arrows: [true, true] });
            new Draw([[Center[0] + 2 * Radius, Center[1]], [Center[0] + 4 * Radius, Center[1]]], this.Style).Line({ Arrows: [false, false], ShowDistance: true, DistanceOverride: `⌀${Math.floor(2 * Radius)}` });
        }
    }

    Line(Options = { Arrows: [false, false], ShowLookVector: false, ShowDistance: false, DistanceOverride: "" }) {
        const Position0 = this.Vectors[0];
        const Position1 = this.Vectors[1];

        const DeltaX = Position1[0] - Position0[0];
        const DeltaY = Position1[1] - Position0[1];

        Ctx.strokeStyle = this.Style.Color || "rgb(0, 0, 0)";
        Ctx.lineWidth = this.Style.Thickness || 2;
        Ctx.beginPath();
        Ctx.moveTo(Position0[0], Position0[1]);
        Ctx.lineTo(Position1[0], Position1[1]);
        Ctx.stroke();

        if (Options.ShowLookVector) {
            const Angle = Math.atan2(DeltaY, DeltaX);
            const PerpX = Math.cos(Angle + Math.PI / 2) * GridSize;
            const PerpY = Math.sin(Angle + Math.PI / 2) * GridSize;

            Ctx.beginPath();
            Ctx.moveTo(Position1[0], Position1[1]);
            Ctx.lineTo(Position1[0] + PerpX, Position1[1] + PerpY);
            Ctx.stroke();
        }

        const Sd = (this.Style.Thickness || 2) / 100;
        if (!Options.Arrows) Options.Arrows = [false, false];
        if (Options.Arrows[0] && !Options.Arrows[1]) {
            new Draw([[Position0[0], Position0[1]], [Position1[0], Position1[1]]]).Arrow({ Hd: Sd, Wd: Sd });
        }

        if (Options.Arrows[0] && Options.Arrows[1]) {
            new Draw([[Position1[0], Position1[1]], [Position0[0], Position0[1]]]).Arrow({ Hd: Sd, Wd: Sd });
            new Draw([[Position0[0], Position0[1]], [Position1[0], Position1[1]]]).Arrow({ Hd: Sd, Wd: Sd });
        }

        if (Options.ShowDistance) {
            new Draw(
                [[Position0[0] + DeltaX / 2, Position0[1] + DeltaY / 2]],
                { Text: "rgb(255, 255, 255)", Foreground: this.Style.Color }
            ).Text(Options.DistanceOverride || Math.floor(Math.hypot(DeltaX, DeltaY)) / GridSize);
        }
    }

    Arrow(Options = { Height: GridSize * 1.25, Width: GridSize * 0.375, Hd: 0, Wd: 0 }) {
        if (!Options.Height) Options.Height = GridSize * 1.25;
        if (!Options.Width) Options.Width = GridSize * 0.375;
        Options.Height += Options.Hd || 0;
        Options.Width += Options.Wd || 0;

        const Position0 = this.Vectors[0];
        const Position1 = this.Vectors[1];

        const Angle = Math.atan2(Position1[1] - Position0[1], Position1[0] - Position0[0]);
        
        const BaseX = Position1[0] - Options.Height * Math.cos(Angle);
        const BaseY = Position1[1] - Options.Height * Math.sin(Angle);
        
        const LeftX = BaseX + Options.Width * Math.cos(Angle + Math.PI / 2);
        const LeftY = BaseY + Options.Width * Math.sin(Angle + Math.PI / 2);
        const RightX = BaseX + Options.Width * Math.cos(Angle - Math.PI / 2);
        const RightY = BaseY + Options.Width * Math.sin(Angle - Math.PI / 2);
        
        Ctx.fillStyle = this.Style.Color || "rgb(0, 0, 0)";
        Ctx.beginPath();
        Ctx.moveTo(...Position1);
        Ctx.lineTo(LeftX, LeftY);
        Ctx.lineTo(RightX, RightY);
        Ctx.closePath();
        Ctx.fill();
    }

    Text(Text = "") {
        const Padding = this.Style.Padding || 4;
        Ctx.font = `${this.Style.Size || 12}px ${this.Style.Font || "monospace"}`;
        const Metrics = Ctx.measureText(Text);
        const Width = Metrics.width;
        const Height = this.Style.Size || 12;

        const RectX = this.Vectors[0][0] - Width / 2 - Padding;
        const RectY = this.Vectors[0][1] - Height / 2 - Padding;

        const RectWidth = Width + Padding * 2;
        const RectHeight = Height + Padding * 2;

        new Draw([[RectX, RectY], [RectX + RectWidth, RectY + RectHeight]], { Fill: this.Style.Color || "rgb(0, 0, 0)" }).Rect();

        Ctx.fillStyle = "rgb(255, 255, 255)";
        Ctx.textBaseline = this.Style.TextBaseline || "middle";
        Ctx.textAlign = this.Style.TextAlign || "center";
        Ctx.fillText(Text, this.Vectors[0][0], this.Vectors[0][1]);
    }
}

new Draw([[750, 350], [100, 100]]).Rect();
new Draw([[750, 350], [750, 500]]).Line();
new Draw([[850, 350], [850, 500]]).Line();
new Draw([[750, 350], [900, 350]]).Line();
new Draw([[750, 450], [900, 450]]).Line();

new Draw([[900.5, 450], [900.5, 475]]).Line();
new Draw([[850, 500.5], [875, 500.5]]).Line();

new Draw([[875, 350], [875, 450]]).Line({ Arrows: [true, true], ShowDistance: true });
new Draw([[750, 475], [850, 475]]).Line({ Arrows: [true, true], ShowDistance: true });
new Draw([[750, 350], [850, 450]]).Line({ Arrows: [true, true], ShowDistance: true });

new Draw([[875, 475], [900, 480]]).Circle({ ShowRadius: true, Segments: 180, Arc: 270, Rotation: 45 });

function DrawGrid(Size = 16) {
    const Width = Canvas.width;
    const Height = Canvas.height;
    Ctx.strokeStyle = "rgba(0, 0, 0, 0.25)";
    Ctx.lineWidth = 1;

    for (let Px = 0; Px <= Width; Px += Size) {
        Ctx.beginPath();
        Ctx.moveTo(Px, 0);
        Ctx.lineTo(Px, Height);
        Ctx.stroke();
    }
    for (let Py = 0; Py <= Height; Py += Size) {
        Ctx.beginPath();
        Ctx.moveTo(0, Py);
        Ctx.lineTo(Width, Py);
        Ctx.stroke();
    }

    Ctx.strokeStyle = Color;
}

function SnapToGrid(Position) {
    return [Math.round(Position[0] / GridSize) * GridSize, Math.round(Position[1] / GridSize) * GridSize];
}

function GetCanvasPoint(Event) {
    const Rect = Canvas.getBoundingClientRect();
    return [Event.clientX - Rect.left, Event.clientY - Rect.top];
}

function UpdateCanvas({ Tool = null, Position0 = null, Position1 = null } = {}) {
    Ctx.clearRect(0, 0, Canvas.width, Canvas.height);
    DrawGrid(GridSize);
    Strokes.forEach(Stroke => Tools[Stroke.Tool][2](Stroke.Position0, Stroke.Position1, Stroke.Thickness));
    if (Tool && Position0 && Position1) Tools[Tool][2](Position0, Position1, Thickness);
}

UpdateCanvas();

const Tools = {
    Rectangle: [undefined, "../images/Rect.svg", (Position0, Position1, Thickness) => new Draw([Position0, Position1], { Thickness: Thickness }).Rect()],
    Circle: [undefined, "../images/Circle.svg", (Position0, Position1, Thickness) => new Draw([Position0, Position1], { Thickness: Thickness }).Circle()],
    Line: [undefined, "../images/Line.svg", (Position0, Position1, Thickness) => new Draw([Position0, Position1], { Thickness: Thickness }).Line()],
    "Arrow Line": [undefined, "../images/Arrow.svg", (Position0, Position1, Thickness) => new Draw([Position0, Position1], { Thickness: Thickness }).Line({ Arrows: [true, false] })],
    "Double Arrow Line": [undefined, "../images/DoubleArrow.svg", (Position0, Position1, Thickness) => new Draw([Position0, Position1], { Thickness: Thickness }).Line({ Arrows: [true, true] })],
    "Descriptive Line": [undefined, "../images/TextedArrow.svg", (Position0, Position1, Thickness) => new Draw([Position0, Position1], { Thickness: Thickness }).Line({ ShowDistance: true })],
    "Descriptive Arrow Line": [undefined, "../images/TextedArrow.svg", (Position0, Position1, Thickness) => new Draw([Position0, Position1], { Thickness: Thickness }).Line({ Arrows: [true, false], ShowDistance: true })],
    "Descriptive Double Arrow Line": [undefined, "../images/TextedDoubleArrow.svg", (Position0, Position1, Thickness) => new Draw([Position0, Position1], { Thickness: Thickness }).Line({ Arrows: [true, true], ShowDistance: true })]
};

Object.keys(Tools).forEach((ToolName) => {
    const Container = Toolbar.querySelector(".Drawing");
    Container.insertAdjacentHTML("beforeend", `<div class="${ToolName}"><img src="${Tools[ToolName][1]}"><span class="Tooltip">${ToolName}</span></div>`);
    Tools[ToolName][0] = Container.lastElementChild;
    Tools[ToolName][0].addEventListener("click", () => {
        Object.keys(Tools).forEach(_ => Tools[_][0].removeAttribute("Active"));
        Tools[ToolName][0].setAttribute("Active", "");
        ActiveTool = ToolName;
    });
});

document.addEventListener("mousedown", Event => {
    if (!ActiveTool || Toolbar.contains(Event.target)) return;
    const Snapped = SnapToGrid(GetCanvasPoint(Event));
    Position0 = [...Snapped];
    Position1 = [...Snapped];
    IsDrawing = true;
    UpdateCanvas({ Tool: ActiveTool, Position0, Position1 });
});

document.addEventListener("mousemove", Event => {
    if (!IsDrawing) return;
    const Snapped = SnapToGrid(GetCanvasPoint(Event));
    Position1 = [...Snapped];
    UpdateCanvas({ Tool: ActiveTool, Position0, Position1 });
});

document.addEventListener("mouseup", () => {
    if (!IsDrawing) return;
    IsDrawing = false;
    Strokes.push({ Tool: ActiveTool, Position0: [...Position0], Position1: [...Position1], Thickness });
    UndoStack.push(JSON.stringify(Strokes));
    RedoStack.length = 0;
    UpdateCanvas();
});

Toolbar.querySelector(".Plus").addEventListener("click", () => {
    Thickness += 0.5;
    document.querySelector(".ThicknessLabel").textContent = `Thickness: ${Thickness.toFixed(1)}px`;
});

Toolbar.querySelector(".Minus").addEventListener("click", () => {
    Thickness = Math.max(0.5, Thickness - 0.5);
    document.querySelector(".ThicknessLabel").textContent = `Thickness: ${Thickness.toFixed(1)}px`;
});

Toolbar.querySelector(".Undo").addEventListener("click", () => {
    if (UndoStack.length <= 1) return;
    RedoStack.push(UndoStack.pop());
    Strokes.length = 0;
    const Last = JSON.parse(UndoStack[UndoStack.length - 1]);
    Last.forEach(Stroke => Strokes.push(Stroke));
    UpdateCanvas();
});

Toolbar.querySelector(".Redo").addEventListener("click", () => {
    if (RedoStack.length === 0) return;
    const Restore = RedoStack.pop();
    UndoStack.push(Restore);
    Strokes.length = 0;
    JSON.parse(Restore).forEach(Stroke => Strokes.push(Stroke));
    UpdateCanvas();
});

Toolbar.querySelector(".Save").addEventListener("click", () => {
    const DataStr = JSON.stringify(Strokes);
    const BlobObj = new Blob([DataStr], { type: "application/json" });
    const URLObj = URL.createObjectURL(BlobObj);
    const Link = document.createElement("a");
    Link.href = URLObj;
    Link.download = "drawing.json";
    Link.click();
    URL.revokeObjectURL(URLObj);
});

Toolbar.querySelector(".Load").addEventListener("click", () => {
    const Input = document.createElement("input");
    Input.type = "file";
    Input.accept = ".json";
    Input.onchange = Event => {
        const File = Event.target.files[0];
        const Reader = new FileReader();
        Reader.onload = Event => {
            try {
                const Loaded = JSON.parse(Event.target.result);
                Strokes.length = 0;
                Loaded.forEach(Stroke => Strokes.push(Stroke));
                UndoStack.push(JSON.stringify(Strokes));
                RedoStack.length = 0;
                UpdateCanvas();
            } catch {
                alert("Failed to load drawing");
            }
        };
        Reader.readAsText(File);
    };
    Input.click();
});