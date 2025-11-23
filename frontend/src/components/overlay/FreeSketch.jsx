import {useEffect, useRef, useState} from 'react';
import { useReactFlow } from '@xyflow/react';
import "../../style/Nodes.css"
import { pathOptions, pointsToPath } from '../utils/Path.jsx';
import {v4 as uuidv4} from "uuid";
import {useStore} from "../../service/useStore.jsx";


function processPoints(points, screenToFlowPosition, sectionWidth, sectionHeight) {
    let x1 = Infinity;
    let y1 = Infinity;
    let x2 = -Infinity;
    let y2 = -Infinity;

    const flowPoints = [];

    for (const point of points) {
        const { x, y } = screenToFlowPosition({ x: point[0]+ sectionWidth, y: point[1]+sectionHeight });
        x1 = Math.min(x1, x);
        y1 = Math.min(y1, y);
        x2 = Math.max(x2, x);
        y2 = Math.max(y2, y);

        flowPoints.push([x, y, point[2]]);
    }

    const thickness = pathOptions.size * 0.5;
    x1 -= thickness;
    y1 -= thickness;
    x2 += thickness;
    y2 += thickness;

    for (const flowPoint of flowPoints) {
        flowPoint[0] -= x1;
        flowPoint[1] -= y1;
    }

    const width = x2 - x1;
    const height = y2 - y1;

    return {
        position: { x: x1, y: y1 },
        width,
        height,
        data: { points: flowPoints, initialSize: { width, height } },
    };
}

export function FreeSketch(leftPanelWidth) {
    const { screenToFlowPosition, getViewport,  } = useReactFlow();
    const {setNodes,nodes }=useStore()

    const sectionWidth = leftPanelWidth.leftPanelWidth.leftPanelWidth +72.5
    const sectionHeight = 104.5;

    const pointRef = useRef([]);
    const [points, setPoints] = useState([]);

    function handlePointerDown(e) {
        // e.target.setPointerCapture(e.pointerId);
        e.currentTarget.setPointerCapture(e.pointerId);

        const nextPoints = [...points, [e.pageX - sectionWidth, e.pageY - sectionHeight, e.pressure]];
        pointRef.current = nextPoints;
        setPoints(nextPoints);
    }

    function handlePointerMove(e) {
        if (e.buttons !== 1) return;
        const currentPoints = pointRef.current;
        const nextPoints = [...currentPoints, [e.pageX - sectionWidth, e.pageY - sectionHeight, e.pressure]];
        pointRef.current = nextPoints;
        setPoints(nextPoints);
    }

    function handlePointerUp(e) {
        // e.target.releasePointerCapture(e.pointerId);
        e.currentTarget.releasePointerCapture(e.pointerId);

        const newNode = {
            id: `card-${uuidv4()}`,
            type: 'freeSketch',
            ...processPoints(points, screenToFlowPosition,sectionWidth, sectionHeight),
        };

        setNodes([...nodes,newNode]);
        setPoints([]);
    }

    return (
        <div
            className="freehand-overlay"
            onPointerDown={handlePointerDown}
            onPointerMove={points.length > 0 ? handlePointerMove : undefined}
            onPointerUp={handlePointerUp}
        >
            <svg>
                {points && <path d={pointsToPath(points, getViewport().zoom)} fill="#000000" />}
            </svg>
        </div>
    );
}
