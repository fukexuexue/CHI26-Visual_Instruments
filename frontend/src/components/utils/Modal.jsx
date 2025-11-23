import "../../style/Utils.css";
import React from "react";
import ReactDOM from "react-dom";

export default function Modal({ title, content, confirmText, cancelText, onConfirm, onCancel }) {
    const handleClickBackground = (e) => {
        if (e.target.classList.contains("modal-overlay")) {
            onCancel();
        }
    };

    return ReactDOM.createPortal(
        <div className="modal-overlay" onClick={handleClickBackground} style={{zIndex: 9999, position: 'fixed', inset: 0}}>
            <div className="modal-box">
                <h2>{title}</h2>
                <hr />
                <p>{content}</p>
                <div className="modal-buttons">
                    <button className="white-button" onClick={onCancel} >
                        {cancelText}
                    </button>
                    <button className="black-button" onClick={onConfirm}>
                        {confirmText}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}
