import React from 'react';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import '../style/StoryEditor.css';
import {useStore} from '../service/useStore';

export default function StoryEditor() {
    const fullText = useStore((state) => state.fullText);
    const setFullText = useStore((state) => state.setFullText);

    const handleChange = (value) => {
        setFullText(value);
    };

    const modules = {
        toolbar: {
            container: "#custom-toolbar"
        }
    };

    return (
        <div className="component-wrapper">
            {/* 自定义工具栏 */}
            <div id="custom-toolbar" className="custom-toolbar">
                <div className="toolbar-group">
                    <select className="tool-select ql-font">
                        <option value="sans-serif" selected>Sans</option>
                        <option value="serif">Serif</option>
                        <option value="monospace">Mono</option>
                    </select>

                    <div className="tool-divider"/>

                    <button className="tool-btn ql-bold"/>
                    <button className="tool-btn ql-italic"/>
                    <button className="tool-btn ql-underline"/>
                    <button className="tool-btn ql-strike"/>

                    <div className="tool-divider"/>

                    <button className="tool-btn ql-list" value="bullet"/>
                    <button className="tool-btn ql-list" value="ordered"/>

                    <div className="tool-divider"/>

                    <button className="tool-btn ql-align" value=""/>
                    <button className="tool-btn ql-align" value="center"/>
                    <button className="tool-btn ql-align" value="right"/>
                    <button className="tool-btn ql-align" value="justify"/>


                    <div className="tool-divider"/>

                    <button className="tool-btn ql-blockquote"/>
                    <button className="tool-btn ql-link"/>

                </div>
            </div>


            {/* 编辑器主体 */}
            <ReactQuill
                value={fullText}
                onChange={handleChange}
                modules={modules}
                placeholder="Start writing your story..."
                className="custom-quill"
            />
        </div>
    );
}
