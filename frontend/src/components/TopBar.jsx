import { useState, useRef } from "react";
import { saveAs } from "file-saver";
import * as docx from "docx";
import mammoth from "mammoth";
import { BlackButton, WhiteButton } from "./utils/Button.jsx";
import { useStore } from "../service/useStore";
import Modal from "./utils/Modal.jsx";
import useService from "../service/useService.jsx";


export default function Topbar() {
    const fileInputRef = useRef();

    const projectName = useStore((s) => s.projectName);
    const setProjectName = useStore((s) => s.setProjectName);

    const fullText = useStore((s) => s.fullText);
    const setFullText = useStore((s) => s.setFullText);

    const setting = useStore((s) => s.setting);
    const setSetting = useStore((s) => s.setSetting);

    const {nodes,edges} = useStore();
    const {updateGlobalSetting}=useService()

    const [showSetting, setShowSetting] = useState(false);
    const [tempSetting, setTempSetting] = useState({
        theme: setting.theme  || "",
        style: setting.style || "",
    });

    const [showModal, setShowModal] = useState(false);


    const handleImportClick = () => {
        fileInputRef.current.click();
    };

    const handleFileChange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const arrayBuffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer });
        setFullText(result.value);
    };

    const handleExportClick = async () => {
        const doc = new docx.Document({
            sections: [
                {
                    properties: {},
                    children: [new docx.Paragraph(fullText)],
                },
            ],
        });

        const blob = await docx.Packer.toBlob(doc);
        saveAs(blob, `${projectName || "export"}.docx`);
    };


    const handleSaveClick = async () => {
        try {
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const fileName = `canvas-${timestamp}.json`;
            const canvasData = JSON.stringify({nodes: nodes, edges: edges}, null, 2);
            
            // 检查是否支持 File System Access API
            if (window.showSaveFilePicker && typeof window.showSaveFilePicker === 'function') {
                try {
                    const canvasFileHandle = await window.showSaveFilePicker({
                        suggestedName: fileName,
                        types: [
                            {
                                description: 'JSON Files',
                                accept: { 'application/json': ['.json'] }
                            }
                        ]
                    });

                    const canvasWritable = await canvasFileHandle.createWritable();
                    await canvasWritable.write(canvasData);
                    await canvasWritable.close();

                    alert('保存成功！');
                    return;
                } catch (fsError) {
                    console.warn('File System Access API 失败，使用传统下载方法:', fsError);
                }
            }
            
            // 回退到传统下载方法
            const blob = new Blob([canvasData], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = fileName;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            
            alert('保存成功！');
        } catch (error) {
            console.error('保存失败:', error);
            alert('保存失败: ' + error.message);
        }
    };
    const handleUploadGlobalSetting= async ()=>{
            try {
                const res = await updateGlobalSetting({
                    global_theme:setting.theme || "",
                    global_style:setting.style || "",
                });
                console.log("后端返回结果:", res);

            } catch (err) {
                console.error("调用 generate 接口出错:", err);
            }

        }

    return (
        <div className="topbar">
            <div style={{ display: "flex", alignItems: "center" }}>
                <BlackButton onClick={handleImportClick}>Import</BlackButton>
                <input
                    ref={fileInputRef}
                    type="file"
                    accept=".docx"
                    style={{ display: "none" }}
                    onChange={handleFileChange}
                />
                <input
                    type="text"
                    placeholder="Enter your project name"
                    className="text-input"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    style={{ marginLeft: 24 }}
                />
            </div>
            <div style={{ position: "relative" }}>
                <WhiteButton onClick={() => setShowSetting((v) => !v)}>Setting</WhiteButton>
                <BlackButton style={{ marginLeft: 12 }} onClick={handleSaveClick}>Save Canvas</BlackButton>
                <BlackButton style={{ marginLeft: 12 }} onClick={handleExportClick}>
                    Export
                </BlackButton>

                {showSetting && (
                    <div
                        style={{
                            position: "absolute",
                            top: "56px",
                            right: 0,
                            backgroundColor: "#fff",
                            border: "1px solid #000",
                            borderRadius: "16px",
                            padding: "24px",
                            boxShadow: "0 0px 4px rgba(0,0,0,0.15)",
                            zIndex: 10,
                            width: "320px",
                        }}
                    >
                        {/* Section 1 */}
                        <div style={{ marginBottom: "24px" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "12px",alignItems:"center" }}>
                                <span style={{ fontWeight: "600" }}>Overall Theme and Value</span>
                                {/*<WhiteButton style={{ padding: "4px 12px", height: "32px" }}>Summarize</WhiteButton>*/}
                            </div>
                            <textarea
                                value={tempSetting.theme}
                                onChange={(e) => setTempSetting({ ...tempSetting, theme: e.target.value })}
                                style={{
                                    width: "calc(100% - 24px)",
                                    minHeight: "180px",
                                    padding: "12px",
                                    border: "0.5px solid #D9D9D9",
                                    borderRadius: "12px",
                                    fontSize: "14px",
                                    resize: "vertical",
                                }}
                            />
                        </div>

                        <hr style={{ border: "none", borderTop: "1px dashed #aaa", marginBottom: "24px" }} />


                        <div style={{ marginBottom: "12px" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "12px",alignItems:"center"  }}>
                                <span style={{ fontWeight: "600" }}>Overall Style and Emotion</span>
                                {/*<WhiteButton style={{ padding: "4px 12px", height: "32px" }}>Summarize</WhiteButton>*/}
                            </div>
                            <textarea
                                value={tempSetting.style}
                                onChange={(e) => setTempSetting({ ...tempSetting, style: e.target.value })}
                                style={{
                                    width: "calc(100% - 24px)",
                                    minHeight: "180px",
                                    padding: "12px",
                                    border: "0.5px solid #D9D9D9",
                                    borderRadius: "12px",
                                    fontSize: "14px",
                                    resize: "vertical",
                                }}
                            />
                        </div>

                        {/* Apply 按钮 */}
                        <div style={{ display: "flex", justifyContent: "flex-end" }}>
                            <BlackButton onClick={()=>{setSetting(tempSetting);setShowModal(true)}}>Apply</BlackButton>
                        </div>
                    </div>
                )}

                {showModal && (
                    <Modal
                        title="Confirm Modification?"
                        content="Your change of setting will be cached here. Click confirm to apply the changes."
                        confirmText="Apply"
                        cancelText="Cancel"
                        onConfirm={() => {
                            handleUploadGlobalSetting()
                            setShowSetting(false);
                            setShowModal(false);
                        }}
                        onCancel={() => setShowModal(false)}
                    />
                )}

            </div>
        </div>
    );
}

