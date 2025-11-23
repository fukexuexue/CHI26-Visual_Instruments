import '../../style/Nodes.css';
import { useState, useRef, useEffect } from 'react';
import { useStore } from "../../service/useStore.jsx";
import expandIcon from "../../assets/icons/Expand.svg";
import unexpandIcon from "../../assets/icons/Unexpand.svg";
import {Handle} from "@xyflow/react";

function PlainTextNode({ id, data }) {
    const { text = "", title = "" } = data;
    const { updateNodeText } = useStore();

    const [isComposing, setIsComposing] = useState(false);
    const [inputValue, setInputValue] = useState(text);

    const textareaRef = useRef(null);

    useEffect(() => {
        setInputValue(text);
    }, [text]);

    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
        }
    }, [inputValue]);

    const handleCompositionStart = () => {
        setIsComposing(true);
    };

    const handleCompositionEnd = (e) => {
        setIsComposing(false);
        updateNodeText(id, e.target.value);
    };

    const handleChange = (e) => {
        setInputValue(e.target.value);
        if (!isComposing) {
            updateNodeText(id, e.target.value);
        }
    };

    return (
        <div className="plain-text-node">
            <Handle type="target" position="left" style={{background: '#D3D3D3'}}/>
            <textarea
                    className="plain-text-node-input"
                    id="text"
                    name="text"
                    ref={textareaRef}
                    onCompositionStart={handleCompositionStart}
                    onCompositionEnd={handleCompositionEnd}
                    onChange={handleChange}
                    value={inputValue}
                    placeholder="Please enter your text here..."
                />
            <Handle type="source" position="right" style={{background: '#D3D3D3'}}/>

        </div>
    );
}

export default PlainTextNode;
