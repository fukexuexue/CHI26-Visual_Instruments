import React, { useState, useRef } from 'react';
import {BlackButton} from "../utils/Button.jsx";
import CIcon from "../../assets/icons/give me unexpected.svg"
import EIcon from "../../assets/icons/give me what i want.svg"
import Modal from "../utils/Modal.jsx";

export default function SelectionOverlay({ canvasMode, handleGenerate }) {
    const [selection, setSelection] = useState(null);
    const startRef = useRef(null);
    const [showCModal, setShowCModal] = useState(false);
    const [showEModal, setShowEModal] = useState(false);

    const isValidSelection = selection && selection.w > 5 && selection.h > 5;
    const isDragging = useRef(false);

    function handlePointerDown(e) {
        if (canvasMode !== 'Generate') return;
        if (e.target.closest('.selection-overlay-buttons')) return;

        const bounds = e.currentTarget.getBoundingClientRect();
        startRef.current = {
            x: e.clientX - bounds.left,
            y: e.clientY - bounds.top
        };

        isDragging.current = true;
    }
    function handlePointerMove(e) {
        if (!startRef.current || canvasMode !== 'Generate') return;

        const bounds = e.currentTarget.getBoundingClientRect();
        const current = { x: e.clientX - bounds.left, y: e.clientY - bounds.top };

        if (isDragging.current) {
            setSelection({
                x: Math.min(startRef.current.x, current.x),
                y: Math.min(startRef.current.y, current.y),
                w: Math.abs(current.x - startRef.current.x),
                h: Math.abs(current.y - startRef.current.y),
            });
        }
    }
    function handlePointerUp() {
        startRef.current = null;
        isDragging.current = false;
    }

    return (
        <div
            style={{ position: 'absolute', inset: 0, zIndex: 24,touchAction: 'none' }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
        >
            {selection && isValidSelection && (
                <div
                    style={{
                        position: 'absolute',
                        left: selection.x,
                        top: selection.y,
                        width: selection.w,
                        height: selection.h,
                        background: 'rgba(155,144,194,0.24)',
                        borderRadius:4,
                        border: '1px dashed #000',
                    }}
                    className="selection-overlay-highlight"
                >
                    <div
                        className="selection-overlay-buttons"
                        onMouseDown={e => e.stopPropagation()}
                        onMouseUp={e => e.stopPropagation()}
                        onClick={e => e.stopPropagation()}
                        style={{
                            position: 'absolute',
                            bottom: -48,
                            left: '50%',
                            transform: 'translateX(-50%)',
                            display: 'flex',
                            gap: '8px',
                        }}
                    >
                        <BlackButton
                            onMouseDown={e => e.stopPropagation()}
                            style={{width: 180}}
                            icon={CIcon}
                            onClick={() => {
                                setSelection(null)
                                handleGenerate(selection,"creative")
                            }}
                            tooltip="Give me unexpected"
                        >
                            Creative Spark
                        </BlackButton>
                        <BlackButton
                            onMouseDown={e => e.stopPropagation()}
                            style={{width: 180}}
                            icon={EIcon}
                            onClick={() => {
                                setSelection(null)
                                handleGenerate(selection,"precise")
                            }}
                            tooltip='Give me what I want'
                        >
                            Exact Craft
                        </BlackButton>
                    </div>

                </div>
            )}

            {/*{showCModal && (*/}
            {/*    <Modal*/}
            {/*        title="Confirm Generation?"*/}
            {/*        content="Are you sure to do creative generation?"*/}
            {/*        confirmText="Generate"*/}
            {/*        cancelText="Cancel"*/}
            {/*        onConfirm={()=>{*/}
            {/*            handleGenerate(selection,"creative")*/}
            {/*            setShowEModal(false);*/}
            {/*    }}*/}
            {/*        onCancel={() => setShowCModal(false)}*/}
            {/*    />*/}
            {/*)}*/}
            {/*{showEModal && (*/}
            {/*    <Modal*/}
            {/*        title="Confirm Generation?"*/}
            {/*        content="Are you sure to do exact craft?"*/}
            {/*        confirmText="Generate"*/}
            {/*        cancelText="Cancel"*/}
            {/*        onConfirm={()=>{*/}
            {/*            handleGenerate(selection,"precise")*/}
            {/*            setShowEModal(false);*/}
            {/*        }}*/}
            {/*        onCancel={() => setShowEModal(false)}*/}
            {/*    />*/}
            {/*)}*/}

        </div>
    );
}
