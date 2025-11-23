import React, { useCallback, useState, useRef, useEffect } from 'react';
import CommentIcon from "../../assets/icons/Comment.svg";
import EditIcon from "../../assets/icons/Edit.png";
import { useReactFlow } from '@xyflow/react';
import { useStore } from '../../service/useStore.jsx';
import '../../style/Nodes.css';
import {v4 as uuidv4} from "uuid";

export default function HighlightText({
                                          text,
                                          textKey,
                                          highlights,
                                          sourceId,
                                          isHighlightMode,
                                      }) {
    const { selectedContext, setSelectedContext, nodes, updateNodeText } = useStore();
    const textContainerRef = useRef(null);
    const popupRef = useRef(null);
    const textareaRef = useRef(null);

    const [isPopupOpen, setIsPopupOpen] = useState(false);
    const [activeAnnotation, setActiveAnnotation] = useState(null);
    const [isEditing, setIsEditing] = useState(false); // 默认不开启编辑模式
    const [editValue, setEditValue] = useState(text);
    const debounceTimeout = useRef(null);

    const sourceItem = nodes.find(item => item.id === sourceId);

    // 当text变化时更新编辑值
    useEffect(() => {
        setEditValue(text);
    }, [text]);

    const handleStartEdit = useCallback(() => {
        setIsEditing(true);
        setEditValue(text);
        // 延迟聚焦，确保DOM已更新
        setTimeout(() => {
            if (textareaRef.current) {
                textareaRef.current.focus();
                textareaRef.current.select();
            }
        }, 0);
    }, [text]);

    const handleSaveEdit = useCallback(() => {
        setIsEditing(false);
        if (editValue !== text) {
            // 更新节点中的文本
            const currentNode = nodes.find(node => node.id === sourceId);
            if (currentNode) {
                const updatedText = {
                    ...currentNode.data.text,
                    [textKey]: editValue
                };
                updateNodeText(sourceId, updatedText);
            }
        }
    }, [editValue, text, textKey, sourceId, nodes, updateNodeText]);

    const handleCancelEdit = useCallback(() => {
        setIsEditing(false);
        setEditValue(text);
    }, [text]);

    const handleKeyDown = useCallback((e) => {
        if (e.key === 'Enter' && e.ctrlKey) {
            handleSaveEdit();
        } else if (e.key === 'Escape') {
            handleCancelEdit();
        }
    }, [handleSaveEdit, handleCancelEdit]);

    const handleAnnotationClick = useCallback(
        (e, highlightText, comment) => {
            e.stopPropagation();
            if (isPopupOpen && activeAnnotation?.highlightText === highlightText) {
                setIsPopupOpen(false);
                setActiveAnnotation(null);
                return;
            }
            setIsPopupOpen(true);
            const rect = e.currentTarget.getBoundingClientRect();
            setActiveAnnotation({
                sourceId,
                textKey,
                highlightText,
                comment,
                position: {
                    x: rect.left + window.scrollX,
                    y: rect.top + window.scrollY,
                },
            });
        },
        [isPopupOpen, activeAnnotation, sourceId, textKey]
    );

    const renderHighlightedText = useCallback(
        (fullText, textHighlights) => {
            // 确保 textHighlights 是一个数组，如果不是则返回原文本
            if (!textHighlights) return fullText;
            if (!Array.isArray(textHighlights)) {
                console.warn('textHighlights is not an array:', textHighlights);
                return fullText;
            }
            if (textHighlights.length === 0) return fullText;
            let lastIndex = 0;
            const parts = [];
            const sortedHighlights = textHighlights
                .map((h) => ({
                    ...h,
                    startIndex: fullText.indexOf(h.highlight, lastIndex),
                }))
                .filter((h) => h.startIndex !== -1)
                .sort((a, b) => a.startIndex - b.startIndex);

            sortedHighlights.forEach((h, index) => {
                const start = h.startIndex;
                const end = start + h.highlight.length;
                if (start > lastIndex) {
                    parts.push(fullText.substring(lastIndex, start));
                }
                parts.push(
                    <mark
                        key={index}
                        className="highlight"
                        style={{position: 'relative', display: 'inline-block'}}
                    >
                        {h.highlight}
                        <span
                            className="annotation-icon"
                            style={{
                                position: 'absolute',
                                top: '0px',
                                right: '-12px',
                                cursor: 'pointer',
                            }}
                            onClick={(e) => handleAnnotationClick(e, h.highlight, h.annotation)}
                        >
                            <img src={CommentIcon} style={{width: 20, height: 20}} alt="comment"/>
                        </span>
                    </mark>
                );
                lastIndex = end;
            });
            if (lastIndex < fullText.length) {
                parts.push(fullText.substring(lastIndex));
            }
            return parts;
        },
        [handleAnnotationClick]
    );

    const mergeAndUpdateHighlights = (fullText, existingHighlights, newHighlight) => {
        // 确保 existingHighlights 是一个数组
        if (!existingHighlights) {
            existingHighlights = [];
        } else if (!Array.isArray(existingHighlights)) {
            console.warn('existingHighlights is not an array:', existingHighlights);
            existingHighlights = [];
        }
        
        const getRange = (highlight) => {
            const start = fullText.indexOf(highlight.highlight);
            return {start, end: start + highlight.highlight.length, annotation: highlight.annotation || ''};
        };

        const newRange = getRange(newHighlight);
        let updatedRanges = [];

        let foundExactMatch = false;

        existingHighlights.forEach((h) => {
            const r = getRange(h);

            if (r.start === newRange.start && r.end === newRange.end) {
                foundExactMatch = true;
                return;
            }

            if (newRange.start > r.start && newRange.end < r.end) {
                updatedRanges.push({ start: r.start, end: newRange.start, annotation: h.annotation });
                updatedRanges.push({ start: newRange.end, end: r.end, annotation: h.annotation });
                return;
            }

            updatedRanges.push(r);
        });

        if (foundExactMatch) {
            return updatedRanges
                .sort((a, b) => a.start - b.start)
                .map(r => ({ highlight: fullText.slice(r.start, r.end), annotation: r.annotation }));
        }

        let merged = [];
        let inserted = false;
        updatedRanges = [...updatedRanges, newRange].sort((a, b) => a.start - b.start);

        for (let r of updatedRanges) {
            if (!merged.length || r.start > merged[merged.length - 1].end) {
                merged.push({ ...r });
            } else {
                merged[merged.length - 1].end = Math.max(merged[merged.length - 1].end, r.end);
            }
        }

        return merged.map(r => ({
            highlight: fullText.slice(r.start, r.end),
            annotation: r.annotation || ''
        }));
    };

    const handleTextSelection = useCallback(() => {
        if (!isHighlightMode || isEditing) return;
        const selection = window.getSelection();
        const selectedText = selection.toString().trim();

        if (
            selectedText.length > 0 &&
            textContainerRef.current &&
            textContainerRef.current.contains(selection.anchorNode)
        ) {
            const newHighlight = { highlight: selectedText, annotation: '' };
            const existingEntry = selectedContext.find((entry) => entry.sourceId === sourceId);

            if (existingEntry) {
                const updatedTextData = { ...existingEntry.data.text };
                const existingHighlights = Array.isArray(updatedTextData[textKey]) ? updatedTextData[textKey] : [];

                updatedTextData[textKey] = mergeAndUpdateHighlights(text, existingHighlights, newHighlight);

                const newContext = selectedContext.map((entry) =>
                    entry.sourceId === sourceId
                        ? { ...entry, data: { ...entry.data, text: updatedTextData } }
                        : entry
                );
                setSelectedContext(newContext);
            } else {
                const newEntry = {
                    id: `selected-${sourceId}-${uuidv4()}`,
                    sourceId,
                    data: {
                        image:sourceItem?.data?.image,
                        imageName:sourceItem?.data?.imageName,
                        text: {
                            selectedObject:sourceItem?.data?.text?.selectedObject,
                            object: sourceItem?.data?.text?.object,
                            [textKey]: [newHighlight]
                        }
                    },
                };
                setSelectedContext([...selectedContext, newEntry]);
            }
        }
        selection.removeAllRanges();
    }, [isHighlightMode, textKey, sourceId, selectedContext, setSelectedContext, isEditing]);

    const saveCommentNow = useCallback(
        (commentValue) => {
            if (!activeAnnotation) return;
            const { sourceId: activeSourceId, textKey: activeTextKey, highlightText } = activeAnnotation;
            const newContext = selectedContext.map((entry) => {
                if (entry.sourceId === activeSourceId) {
                    const existingHighlights = Array.isArray(entry.data.text[activeTextKey]) ? entry.data.text[activeTextKey] : [];
                    const updatedHighlights = existingHighlights.map((h) =>
                        h.highlight === highlightText ? { ...h, annotation: commentValue } : h
                    );
                    return {
                        ...entry,
                        data: {
                            ...entry.data,
                            text: {
                                ...entry.data.text,
                                [activeTextKey]: updatedHighlights,
                            },
                        },
                    };
                }
                return entry;
            });
            setSelectedContext(newContext);
        },
        [activeAnnotation, selectedContext, setSelectedContext]
    );

    useEffect(() => {
        if (activeAnnotation) {
            if (debounceTimeout.current) clearTimeout(debounceTimeout.current);
            debounceTimeout.current = setTimeout(() => {
                saveCommentNow(activeAnnotation.comment);
            }, 300);
        }
        return () => {
            if (debounceTimeout.current) clearTimeout(debounceTimeout.current);
        };
    }, [activeAnnotation?.comment, saveCommentNow]);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (
                popupRef.current &&
                !popupRef.current.contains(e.target) &&
                !textContainerRef.current.contains(e.target)
            ) {
                setIsPopupOpen(false);
                setActiveAnnotation(null);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <>
            <div
                ref={textContainerRef}
                className={`card-section-body ${isHighlightMode ? 'highlightable' : ''} ${isEditing ? 'editing' : ''}`}
                onMouseUp={handleTextSelection}
                onTouchEnd={(e) => {
                    e.preventDefault();
                    handleTextSelection();
                }}
            >
                {isEditing ? (
                    <div className="edit-container">
                        <textarea
                            ref={textareaRef}
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onKeyDown={handleKeyDown}
                            onBlur={handleSaveEdit}
                            className="edit-textarea"
                            placeholder="Enter your story..."
                            autoFocus
                        />
                        <div className="edit-controls">
                            <button 
                                className="edit-save-btn" 
                                onClick={handleSaveEdit}
                                title="Save (Ctrl+Enter)"
                            >
                                Save
                            </button>
                            <button 
                                className="edit-cancel-btn" 
                                onClick={handleCancelEdit}
                                title="Cancel (Esc)"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="text-display-container">
                        <div className="text-content">
                            {renderHighlightedText(text, highlights)}
                        </div>
                        <button 
                            className="edit-button"
                            onClick={handleStartEdit}
                            title="Edit text"
                        >
                            <img src={EditIcon} alt="Edit" style={{width: 16, height: 16}} />
                        </button>
                    </div>
                )}
            </div>

            {isPopupOpen && activeAnnotation && (
                <div
                    ref={popupRef}
                    className="annotation-popup"
                    style={{
                        top: activeAnnotation.position.y - 200,
                        left: activeAnnotation.position.x - 40,
                    }}
                >
          <textarea
              value={activeAnnotation.comment}
              onChange={(e) => {
                  const value = e.target.value;
                  setActiveAnnotation((prev) => ({ ...prev, comment: value }));
              }}
              placeholder="Add a comment..."
          />
                </div>
            )}
        </>
    );
}
