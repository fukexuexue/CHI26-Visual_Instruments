import '../../style/Utils.css';

export function BlackButton({icon, children, onClick, style,tooltip,onMouseDown}) {
    return (
        <button className="black-button" onClick={onClick} style={style} onMouseDown={onMouseDown}>
            <div className="tool-button-wrapper">
                {icon && <img style={{color: "white", marginRight: 12}} src={icon}></img>}
                { tooltip &&
                    <div className="custom-tooltip">
                        {tooltip}
                </div>}
            </div>

            {children}
        </button>
    );
}

export function WhiteButton({icon, children, onClick, style}) {
    return (
        <button className="white-button" onClick={onClick} style={style}>
            <div className="tool-button-wrapper">
                {icon && <span className="icon">{icon}</span>}
            </div>
            {children}
        </button>
    );
}


export function ToolButton({icon, onClick, style, active = false, name}) {
    return (
        <div className="tool-button-wrapper">
            <button
                className={`tool-button ${active ? "active" : ""}`}
                onClick={onClick}
                style={style}
            >
                <span className="icon">{icon}</span>
            </button>
            <div className="custom-tooltip">
                {name}
            </div>
        </div>
    );
}


