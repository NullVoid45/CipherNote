import React, { useEffect, useRef, useState } from 'react';
import { useNoteStore } from '../store';
import { decryptText } from '../utils/cipher';
import { Network, Zap, RotateCcw, HelpCircle, Eye, MoreVertical } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface PhysicalNode {
  id: string;
  title: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  isDragging: boolean;
  isActive: boolean;
}

interface PhysicalLink {
  source: string;
  target: string;
}

export default function GraphCanvas() {
  const { notes, activeNoteId, settings, setActiveNoteId, setActiveTab, highlightedNodeId, setHighlightedNodeId } = useNoteStore();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  
  // Standard references for the animation loop
  const nodesRef = useRef<PhysicalNode[]>([]);
  const linksRef = useRef<PhysicalLink[]>([]);
  const draggingNodeRef = useRef<PhysicalNode | null>(null);
  const transformRef = useRef({ x: 0, y: 0, scale: 1 });
  const mouseRef = useRef({ x: 0, y: 0, isDown: false });
  const hasDraggedRef = useRef(false);

  const [physicsArmed, setPhysicsArmed] = useState(true);
  const [showGraphHelp, setShowGraphHelp] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showGuidance, setShowGuidance] = useState(false);

  // Parse notes and link references
  useEffect(() => {
    // Re-bind nodes, maintaining positions of existing nodes if possible
    const currentNodesMap = new Map<string, PhysicalNode>();
    nodesRef.current.forEach(n => currentNodesMap.set(n.id, n));

    const newNodes = notes.map((note) => {
      const existing = currentNodesMap.get(note.id);
      const isSelected = note.id === activeNoteId;
      // Proportional size based on content volume!
      const contentWeight = Math.min((note.content || '').length / 30, 16);
      const radius = 10 + contentWeight;

      return {
        id: note.id,
        title: note.title || 'Untitled Note',
        x: existing ? existing.x : Math.random() * 300 + 150,
        y: existing ? existing.y : Math.random() * 200 + 150,
        vx: existing ? existing.vx : 0,
        vy: existing ? existing.vy : 0,
        radius,
        isDragging: existing ? existing.isDragging : false,
        isActive: isSelected
      };
    });

    // Parse double bracket [[Note Title]] linked connections
    const newLinks: PhysicalLink[] = [];
    notes.forEach((note) => {
      let contentToCheck = note.content;
      if (note.isEncrypted && note.cipheredText) {
        try {
          contentToCheck = decryptText(note.cipheredText, settings.cipherKey);
        } catch {
          // ignore
        }
      }
      const matches: string[] = contentToCheck.match(/\[\[(.*?)\]\]/g) || [];
      matches.forEach((match) => {
        const targetTitle = match.slice(2, -2).trim();
        const targetNote = notes.find((n) => n.title.toLowerCase() === targetTitle.toLowerCase());
        if (targetNote && targetNote.id !== note.id) {
          // Avoid creating absolute duplicate back-and-forth lines
          const alreadyLinked = newLinks.some(
            l => (l.source === note.id && l.target === targetNote.id) || 
                 (l.source === targetNote.id && l.target === note.id)
          );
          if (!alreadyLinked) {
            newLinks.push({ source: note.id, target: targetNote.id });
          }
        }
      });
    });

    nodesRef.current = newNodes;
    linksRef.current = newLinks;
  }, [notes, activeNoteId]);

  // Main canvas animation and physics frame loop
  useEffect(() => {
    let animId: number;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Handle HiDPI scaling
    const dpr = window.devicePixelRatio || 1;
    const handleResize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.scale(dpr, dpr);
    };
    
    handleResize();
    window.addEventListener('resize', handleResize);

    const runPhysicsWithForces = () => {
      const nodes = nodesRef.current;
      const links = linksRef.current;

      const width = canvas.width / dpr;
      const height = canvas.height / dpr;
      const centerX = width / 2;
      const centerY = height / 2;

      // Parameters for force equations
      const repulsionStrength = 220; // Coulomb constant
      const springLength = 120; // Natural hooke length
      const springStrength = 0.055; // Hooke coefficient
      const gravityStrength = 0.015; // Gravity pull toward screen center
      const dampingFactor = 0.90; // Inertia friction damping

      // 1. Repulsion Force: Coulomb's Law (repel all nodes from each other)
      for (let i = 0; i < nodes.length; i++) {
        const nodeA = nodes[i];
        if (nodeA.isDragging) continue;

        for (let j = 0; j < nodes.length; j++) {
          if (i === j) continue;
          const nodeB = nodes[j];

          const dx = nodeA.x - nodeB.x;
          const dy = nodeA.y - nodeB.y;
          const distSq = dx * dx + dy * dy + 1; // Prevent zero divide
          const dist = Math.sqrt(distSq);

          if (dist < 400) {
            // Apply electrostatic charge force
            const force = (repulsionStrength * nodeB.radius) / distSq;
            nodeA.vx += (dx / dist) * force;
            nodeA.vy += (dy / dist) * force;
          }
        }
      }

      // 2. Spring Force: Hooke's Law (linked nodes pull each other together)
      links.forEach((link) => {
        const nodeA = nodes.find(n => n.id === link.source);
        const nodeB = nodes.find(n => n.id === link.target);

        if (nodeA && nodeB) {
          const dx = nodeB.x - nodeA.x;
          const dy = nodeB.y - nodeA.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const diff = dist - springLength;

          // Restoring tension force
          const force = diff * springStrength;
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;

          if (!nodeA.isDragging) {
            nodeA.vx += fx;
            nodeA.vy += fy;
          }
          if (!nodeB.isDragging) {
            nodeB.vx -= fx;
            nodeB.vy -= fy;
          }
        }
      });

      // 3. Gravity Force: slight attraction to screen center so nothing drifts off
      nodes.forEach((node) => {
        if (node.isDragging) return;

        const dx = centerX - node.x;
        const dy = centerY - node.y;

        node.vx += dx * gravityStrength;
        node.vy += dy * gravityStrength;

        // Apply friction damping
        node.vx *= dampingFactor;
        node.vy *= dampingFactor;

        // Apply velocities to coordinates
        node.x += node.vx;
        node.y += node.vy;

        // Screen Boundaries Clamping
        const margin = 30;
        node.x = Math.max(margin, Math.min(width - margin, node.x));
        node.y = Math.max(margin, Math.min(height - margin, node.y));
      });
    };

    // Rendering frame loop
    const renderFrame = () => {
      if (physicsArmed) {
        runPhysicsWithForces();
      }

      const rect = canvas.getBoundingClientRect();
      const width = rect.width;
      const height = rect.height;

      // Dark vs Light palette config
      const isDark = settings.theme === 'dark';
      const bgColor = isDark ? '#0a0a0a' : '#ffffff';
      const linkColor = isDark ? 'rgba(99, 102, 241, 0.2)' : 'rgba(99, 102, 241, 0.15)';
      const nodeFillDefault = isDark ? '#171717' : '#f5f5f5';
      const nodeStrokeDefault = isDark ? '#262626' : '#e5e5e5';
      const textFillDefault = isDark ? '#a3a3a3' : '#525252';

      // Clear Canvas
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, width, height);

      ctx.save();
      ctx.translate(transformRef.current.x, transformRef.current.y);
      ctx.scale(transformRef.current.scale, transformRef.current.scale);

      // Raw subtle grid backdrop (Obsidian grid layout feel)
      ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.015)' : 'rgba(0,0,0,0.015)';
      ctx.lineWidth = 1;
      const gridSize = 40;
      // Make grid infinite relative to camera!
      const startX = -Math.round(transformRef.current.x / transformRef.current.scale / gridSize) * gridSize;
      const endX = startX + width / transformRef.current.scale + gridSize;
      const startY = -Math.round(transformRef.current.y / transformRef.current.scale / gridSize) * gridSize;
      const endY = startY + height / transformRef.current.scale + gridSize;

      for (let x = startX - gridSize; x < endX; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, startY - gridSize);
        ctx.lineTo(x, endY);
        ctx.stroke();
      }
      for (let y = startY - gridSize; y < endY; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(startX - gridSize, y);
        ctx.lineTo(endX, y);
        ctx.stroke();
      }

      const nodes = nodesRef.current;
      const links = linksRef.current;

      // Render links first
      ctx.lineWidth = 1.5;
      links.forEach((link) => {
        const nodeA = nodes.find(n => n.id === link.source);
        const nodeB = nodes.find(n => n.id === link.target);

        if (nodeA && nodeB) {
          const isDimmed = highlightedNodeId && (nodeA.id !== highlightedNodeId && nodeB.id !== highlightedNodeId);
          ctx.beginPath();
          ctx.strokeStyle = isDimmed ? (isDark ? 'rgba(99, 102, 241, 0.05)' : 'rgba(99, 102, 241, 0.03)') : linkColor;
          ctx.moveTo(nodeA.x, nodeA.y);
          ctx.lineTo(nodeB.x, nodeB.y);
          ctx.stroke();
        }
      });

      // Render Nodes second
      nodes.forEach((node) => {
        const isDragging = draggingNodeRef.current?.id === node.id;
        const isDimmed = highlightedNodeId && node.id !== highlightedNodeId;
        
        ctx.globalAlpha = isDimmed ? 0.15 : 1.0;
        
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.radius / transformRef.current.scale, 0, 2 * Math.PI);

        // Styling hierarchy colors
        if (node.isActive || node.id === highlightedNodeId) {
          // Active selected note glows blue
          ctx.fillStyle = 'rgba(99, 102, 241, 0.25)';
          ctx.strokeStyle = '#6366f1';
          ctx.lineWidth = 2.5 / transformRef.current.scale;
        } else if (isDragging) {
          ctx.fillStyle = isDark ? '#1e1b4b' : '#e0e7ff';
          ctx.strokeStyle = '#818cf8';
          ctx.lineWidth = 2 / transformRef.current.scale;
        } else {
          ctx.fillStyle = nodeFillDefault;
          ctx.strokeStyle = nodeStrokeDefault;
          ctx.lineWidth = 1.5 / transformRef.current.scale;
        }
        
        ctx.fill();
        ctx.stroke();

        // Inner core point inside node
        ctx.beginPath();
        ctx.arc(node.x, node.y, (node.isActive || node.id === highlightedNodeId ? 4 : 2) / transformRef.current.scale, 0, 2 * Math.PI);
        ctx.fillStyle = (node.isActive || node.id === highlightedNodeId) ? '#6366f1' : (isDark ? '#525252' : '#a3a3a3');
        ctx.fill();

        // Note title label offset
        ctx.font = (node.id === highlightedNodeId) ? `700 ${13 / transformRef.current.scale}px Inter, sans-serif` : `500 ${11 / transformRef.current.scale}px Inter, sans-serif`;
        ctx.fillStyle = (node.isActive || node.id === highlightedNodeId) 
          ? (isDark ? '#e0e7ff' : '#4f46e5') 
          : textFillDefault;
        ctx.textAlign = 'center';
        ctx.fillText(node.title, node.x, node.y + (node.radius + 15) / transformRef.current.scale);
        ctx.globalAlpha = 1.0;
      });

      ctx.restore();

      animId = requestAnimationFrame(renderFrame);
    };

    renderFrame();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
    };
  }, [physicsArmed, settings.theme]);

  // Handle Drag physics mouse operations
  const getCanvasMousePos = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0, rawX: 0, rawY: 0 };
    const rawX = e.clientX - rect.left;
    const rawY = e.clientY - rect.top;
    return {
      rawX, rawY,
      x: (rawX - transformRef.current.x) / transformRef.current.scale,
      y: (rawY - transformRef.current.y) / transformRef.current.scale
    };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const mousePos = getCanvasMousePos(e);
    mouseRef.current = { ...mousePos, isDown: true };
    hasDraggedRef.current = false;

    // Detect if mouse clicked inside a node sphere radius
    const nodes = nodesRef.current;
    let clickedNode: PhysicalNode | null = null;

    for (let i = nodes.length - 1; i >= 0; i--) {
      const node = nodes[i];
      const dx = mousePos.x - node.x;
      const dy = mousePos.y - node.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist <= node.radius + 10) {
        clickedNode = node;
        break;
      }
    }

    if (clickedNode) {
      clickedNode.isDragging = true;
      draggingNodeRef.current = clickedNode;
      setActiveNoteId(clickedNode.id);
    } else {
      // Background click -> pan mode
      isPanningRef.current = true;
      lastPanRef.current = { x: mousePos.rawX, y: mousePos.rawY };
    }
  };

  const isPanningRef = useRef(false);
  const lastPanRef = useRef({ x: 0, y: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (mouseRef.current.isDown) {
      if (highlightedNodeId) setHighlightedNodeId(null);
    }
    
    if (!mouseRef.current.isDown) return;
    const mousePos = getCanvasMousePos(e);

    const matchNode = draggingNodeRef.current;
    if (matchNode) {
      hasDraggedRef.current = true;
      // Pin physics coordinate immediately to cursor
      const node = nodesRef.current.find(n => n.id === matchNode.id);
      if (node) {
        node.x = mousePos.x;
        node.y = mousePos.y;
        node.vx = 0;
        node.vy = 0;
      }
    } else if (isPanningRef.current) {
      hasDraggedRef.current = true;
      transformRef.current.x += (mousePos.rawX - lastPanRef.current.x);
      transformRef.current.y += (mousePos.rawY - lastPanRef.current.y);
      lastPanRef.current = { x: mousePos.rawX, y: mousePos.rawY };
    }
  };

  const handleMouseUp = () => {
    const matchNode = draggingNodeRef.current;
    if (matchNode) {
      const node = nodesRef.current.find(n => n.id === matchNode.id);
      if (node) {
        node.isDragging = false;
      }
      if (!hasDraggedRef.current) {
        setActiveNoteId(matchNode.id);
        setActiveTab('notes');
      }
    }
    draggingNodeRef.current = null;
    isPanningRef.current = false;
    mouseRef.current.isDown = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const mousePos = getCanvasMousePos(e as unknown as React.MouseEvent<HTMLCanvasElement>);
    const zoomIntensity = 0.1;
    const wheel = e.deltaY < 0 ? 1 : -1;
    const newScale = transformRef.current.scale * Math.exp(wheel * zoomIntensity);
    
    // Limits
    if (newScale < 0.1 || newScale > 5) return;
    
    // Zoom around mouse
    transformRef.current.x -= mousePos.x * (newScale - transformRef.current.scale);
    transformRef.current.y -= mousePos.y * (newScale - transformRef.current.scale);
    transformRef.current.scale = newScale;
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const mousePos = getCanvasMousePos(e);
    const nodes = nodesRef.current;
    
    for (let i = nodes.length - 1; i >= 0; i--) {
      const node = nodes[i];
      const dx = mousePos.x - node.x;
      const dy = mousePos.y - node.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist <= node.radius + 15) {
        setActiveNoteId(node.id);
        break;
      }
    }
  };

  const resetNodeLayout = () => {
    nodesRef.current.forEach((node) => {
      node.x = Math.random() * 300 + 150;
      node.y = Math.random() * 200 + 150;
      node.vx = 0;
      node.vy = 0;
    });
  };

  return (
    <div className={`flex-1 h-full flex flex-col transition overflow-hidden relative ${
      settings.theme === 'dark' ? 'bg-neutral-950' : 'bg-white'
    }`}>
      
      {/* GRAPH VIEW HEADER CONTROL */}
      <div className={`px-6 py-4 border-b flex items-center justify-between shrink-0 bg-neutral-900/10 ${
        settings.theme === 'dark' ? 'border-neutral-900' : 'border-neutral-200'
      }`}>
        <div className="flex items-center space-x-2.5">
          <Network className="w-5 h-5 text-blue-400" />
          <h2 className="font-display font-semibold text-sm select-none">
            Thought Graph
          </h2>
        </div>

        <div className="flex items-center space-x-2 relative">
          <button
            onClick={() => setShowMenu(!showMenu)}
            className="p-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-neutral-400 border border-neutral-800 transition cursor-pointer"
          >
            <MoreVertical className="w-4 h-4" />
          </button>
          
          <AnimatePresence>
            {showMenu && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: -10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: -10 }}
                className={`absolute right-0 top-full mt-2 w-48 rounded-xl border shadow-xl z-50 overflow-hidden ${
                  settings.theme === 'dark' ? 'bg-neutral-900 border-neutral-800' : 'bg-white border-neutral-200'
                }`}
              >
                <button
                  onClick={() => { resetNodeLayout(); setShowMenu(false); }}
                  className="w-full flex items-center px-4 py-3 text-xs gap-3 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
                >
                  <RotateCcw className="w-4 h-4 text-blue-400" />
                  <span>Recenter Canvas</span>
                </button>
                <button
                  onClick={() => { setPhysicsArmed(!physicsArmed); setShowMenu(false); }}
                  className="w-full flex items-center px-4 py-3 text-xs gap-3 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
                >
                  <Zap className={`w-4 h-4 ${physicsArmed ? 'text-emerald-500 animate-pulse' : 'text-neutral-500'}`} />
                  <span>{physicsArmed ? 'Forces Active' : 'Forces Suspended'}</span>
                </button>
                <button
                  onClick={() => { setShowGuidance(true); setShowMenu(false); }}
                  className="w-full flex items-center px-4 py-3 text-xs gap-3 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
                >
                  <HelpCircle className="w-4 h-4 text-neutral-400" />
                  <span>Help & Info</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* CANVAS VIEWPORT */}
      <div className="flex-1 w-full h-full relative overflow-hidden">
        <canvas
          ref={canvasRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onWheel={handleWheel}
          onTouchStart={(e) => {
            if (e.touches[0]) {
              const touch = e.touches[0];
              const mouseEvent = new MouseEvent("mousedown", {
                clientX: touch.clientX,
                clientY: touch.clientY,
              });
              canvasRef.current?.dispatchEvent(mouseEvent);
            }
          }}
          onTouchMove={(e) => {
            if (highlightedNodeId) setHighlightedNodeId(null);
            if (e.touches[0]) {
              const touch = e.touches[0];
              const mouseEvent = new MouseEvent("mousemove", {
                clientX: touch.clientX,
                clientY: touch.clientY,
              });
              canvasRef.current?.dispatchEvent(mouseEvent);
            }
          }}
          onTouchEnd={() => {
            const mouseEvent = new MouseEvent("mouseup", {});
            canvasRef.current?.dispatchEvent(mouseEvent);
          }}
          className="w-full h-full cursor-grab active:cursor-grabbing block"
        />

      <AnimatePresence>
        {showGuidance && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-white/60 dark:bg-black/60 backdrop-blur-sm pointer-events-auto"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className={`relative w-full max-w-sm p-6 rounded-3xl border shadow-xl text-center ${
                settings.theme === 'dark' ? 'bg-neutral-900 border-neutral-800' : 'bg-white border-neutral-200'
              }`}
            >
              <button 
                className="absolute top-4 right-4 text-neutral-400 hover:text-neutral-800 dark:hover:text-white transition-colors"
                onClick={() => setShowGuidance(false)}
              >
                <Eye className="w-5 h-5" />
              </button>
              
              <h2 className={`text-base font-semibold tracking-wide uppercase mb-6 ${settings.theme === 'dark' ? 'text-neutral-200' : 'text-neutral-800'}`}>
                Dynamic Network Guidance
              </h2>
              
              <div className={`flex flex-col space-y-4 text-xs font-mono text-left ${settings.theme === 'dark' ? 'text-neutral-400' : 'text-neutral-600'}`}>
                <div className={`flex items-center justify-between px-4 py-3 rounded-xl ${settings.theme === 'dark' ? 'bg-neutral-800/50' : 'bg-neutral-50'}`}>
                  <div className="flex items-center space-x-3">
                    <span className="w-3 h-3 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]"></span>
                    <span>Graph Composition Matrix</span>
                  </div>
                </div>
                
                <div className={`px-4 py-3 space-y-2 rounded-xl border ${settings.theme === 'dark' ? 'border-neutral-800 bg-neutral-900/50' : 'border-neutral-200 bg-white'}`}>
                  <p>• Nodes are sized by text length metrics.</p>
                  <p>• Draggable nodes hook onto cursor coordinates.</p>
                  <p>• Tap loaded notes opens markdown editor.</p>
                  <p>• Scroll to zoom, drag background to pan infinite canvas.</p>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      </div>

    </div>
  );
}
