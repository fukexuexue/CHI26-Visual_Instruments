import React, { useRef, useState, useEffect, useCallback } from 'react';
import { useReactFlow } from '@xyflow/react';
import { v4 as uuidv4 } from 'uuid';
import useService from "../../service/useService.jsx";
import html2canvas from "html2canvas";
import {useStore} from "../../service/useStore.jsx";

export default function LassoImage({ imageUrl, isLassoMode,isExtractMode,sourceId }) {
    const canvasRef = useRef(null);
    const containerRef = useRef(null);

    const [imgEl, setImgEl] = useState(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [points, setPoints] = useState([]);
    const [pendingCrop, setPendingCrop] = useState(null);

    const { addNodes ,setEdges,edges,nodes,fullText,setNodes,combineCollagePos,baseURL,updateNodeDataById} = useStore();
    const { getViewport } = useReactFlow();
    const {extract}=useService()
    const allSelectedObject=Array.from(
        new Set(
            nodes
                .filter(node => node.type === 'card')
                .flatMap(node => node.data?.text?.selectedObject || [])
        )
    )

    useEffect(() => {
        if (!imageUrl) return;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            setImgEl(img);
            const canvas = canvasRef.current;
            const container = containerRef.current;
            if (!canvas || !container) return;

            const cw = container.clientWidth;
            const ch = (img.height / img.width) * cw;

            const dpr = window.devicePixelRatio || 1;
            canvas.width = Math.round(cw * dpr);
            canvas.height = Math.round(ch * dpr);
            canvas.style.width = `${cw}px`;
            canvas.style.height = `${ch}px`;

            const ctx = canvas.getContext('2d');
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, cw, ch);
            ctx.drawImage(img, 0, 0, cw, ch);
        };
        img.src = imageUrl;
    }, [imageUrl]);


    const redraw = useCallback(() => {
        if (!imgEl || !canvasRef.current) return;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        const cw = parseFloat(canvas.style.width);
        const ch = parseFloat(canvas.style.height);

        ctx.clearRect(0, 0, cw, ch);
        ctx.drawImage(imgEl, 0, 0, cw, ch);

        if (points.length >= 2) {
            ctx.beginPath();
            ctx.moveTo(points[0].x, points[0].y);
            for (let i = 1; i < points.length; i++) {
                ctx.lineTo(points[i].x, points[i].y);
            }
            ctx.closePath();
            ctx.lineWidth = 2;
            ctx.strokeStyle = '#000000';
            ctx.stroke();
        }

        if (pendingCrop) {

            ctx.save();
            ctx.globalAlpha = 0.15;
            ctx.fillStyle = '#000';
            ctx.fillRect(0, 0, cw, ch);
            ctx.restore();
        }
    }, [imgEl, points, pendingCrop]);

    useEffect(() => {
        redraw();
    }, [redraw]);


    const getLocalPoint = useCallback((e) => {
        const viewport = getViewport();
        const zoom = viewport.zoom;
        const rect = canvasRef.current.getBoundingClientRect();

        return { x: (e.clientX - rect.left)/zoom, y: (e.clientY - rect.top)/zoom };

    }, []);


    const handleExtract = useCallback(async (pendingCrop) => {
        const sourceItem = nodes.find(item => item.id === sourceId);

        const newNode = {
            id: `card-${uuidv4()}`,
            type: 'card',
            position: { x: sourceItem.position.x + 400, y: sourceItem?.position.y },
            data: {
                imageName:"",
                image: '',
                text: {
                    story: '',
                    keywords: [],
                    object: [],
                    selectedObject:[]
                },
                loading: true,
                source:[sourceId]
            },
        };
        addNodes([newNode]);

        const newEdges = [{
            id: `${sourceItem.id}-${newNode.id}`,
            source: sourceItem.id,
            target: newNode.id,
            deletable: false,
        }];
        setEdges([...edges, ...newEdges]);

        try {
            const res = await extract({
                figure_name:sourceItem?.data?.imageName?? "",
                object_list:allSelectedObject ?? [],
                full_text:fullText ?? "",
                screenshot:pendingCrop || ""
            });
            console.log("后端返回结果:", res);

            Object.entries(res).forEach(([key, value], idx) => {
                updateNodeDataById(newNode.id, {
                    imageName: key,
                    image: value?.image_url ? `${baseURL}${value.image_url}` : "",
                    text: {
                        story: value?.story ?? "",
                        keywords: value?.keywords ? value.keywords.split(",").map(k => k.trim()) : [],
                        object: value?.object ? value.object.split(",").map(k => k.trim()) : [],
                        selectedObject: []
                    },
                    loading: false,
                    source: [sourceId]
                });
            });


        } catch (err) {
            console.error("调用 generate 接口出错:", err);
        }

    }, [nodes, setEdges, setNodes, addNodes,pendingCrop]);

    const onPointerDown = useCallback((e) => {
        if (!( isLassoMode || isExtractMode)|| !imgEl) return;
        e.preventDefault();
        e.stopPropagation();

        if (pendingCrop) setPendingCrop(null);

        const p = getLocalPoint(e);
        setPoints([p]);
        setIsDrawing(true);

        try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch(_) {}
    }, [isLassoMode, isExtractMode,imgEl, getLocalPoint, pendingCrop]);


    const onPointerMove = useCallback((e) => {
        if (!isDrawing || !( isLassoMode || isExtractMode)  || !imgEl) return;
        e.preventDefault();
        e.stopPropagation();
        const p = getLocalPoint(e);
        setPoints(prev => {
            const next = [...prev, p];
            return next;
        });
    }, [isDrawing, isLassoMode,isExtractMode, imgEl, getLocalPoint]);


    const onPointerUp = useCallback((e) => {
        if (!isDrawing || points.length < 3 || !imgEl) {
            setIsDrawing(false);
            setPoints([]);
            return;
        }
        e.preventDefault();
        e.stopPropagation();

        const canvas = canvasRef.current;
        const cssW = parseFloat(canvas.style.width);
        const cssH = parseFloat(canvas.style.height);
        const scaleX = imgEl.width / cssW;
        const scaleY = imgEl.height / cssH;

        const off = document.createElement('canvas');
        off.width = imgEl.width;
        off.height = imgEl.height;
        const octx = off.getContext('2d');

        octx.drawImage(imgEl, 0, 0, off.width, off.height);

        const path = new Path2D();
        path.moveTo(points[0].x * scaleX, points[0].y * scaleY);
        for (let i = 1; i < points.length; i++) {
            path.lineTo(points[i].x * scaleX, points[i].y * scaleY);
        }
        path.closePath();

        const imgData = octx.getImageData(0, 0, off.width, off.height);
        const data = imgData.data;
        for (let y = 0; y < off.height; y++) {
            for (let x = 0; x < off.width; x++) {
                if (!octx.isPointInPath(path, x, y)) {
                    const idx = (y * off.width + x) * 4;
                    data[idx + 3] = 0;
                }
            }
        }
        octx.putImageData(imgData, 0, 0);

        const dataUrl = off.toDataURL('image/png');
        setPendingCrop(dataUrl);

        setIsDrawing(false);
        setPoints([]);
    }, [isDrawing, points, imgEl]);


    const onClickToInsert = useCallback((e) => {
        if (!pendingCrop) return;
        e.preventDefault();
        e.stopPropagation();

        if(isExtractMode){
            handleExtract(pendingCrop)
            setPendingCrop(null);
        }

        if(isLassoMode){
            const flowPos = { x: combineCollagePos.x+12, y: combineCollagePos.y+12 };
            addNodes([{
                id: `image-${uuidv4()}`,
                type: 'image',
                position: flowPos,
                data: {
                    imageName:nodes.find(n => n.id === sourceId)?.data?.imageName,
                    imageSrc: pendingCrop ,
                    source:[sourceId]
                },
            }]);
            setPendingCrop(null);
        }

    }, [pendingCrop, addNodes]);


    return (
        <div
            ref={containerRef}
            style={{ width: '100%', height: 'auto', position: 'relative' }}
        >
            <canvas
                ref={canvasRef}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onClick={onClickToInsert}
                style={{
                    display: 'block',
                    width: '100%',
                    height: 'auto',
                    cursor: isLassoMode  ? (pendingCrop ? 'copy' : 'crosshair') : 'default',
                    touchAction: 'none',
                    userSelect: 'none'
                }}
            />
        </div>
    );
}
