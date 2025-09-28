// Advanced Widget System for CivetWeb Real-time Display
class WidgetSystem {
    constructor() {
        this.widgets = new Map();
        this.draggedWidget = null;
        this.dragOffset = { x: 0, y: 0 };
        this.resizing = null;
        this.gridSize = 20;
        this.snapIndicator = null;
        this.parameterBindings = new Map();
        this.focusedWidget = null;

        this.init();
    }

    init() {
        this.createSnapIndicator();
        this.setupGlobalEventHandlers();
        this.setupCanvasDropTarget();
    }

    createSnapIndicator() {
        this.snapIndicator = document.createElement('div');
        this.snapIndicator.className = 'snap-indicator';
        this.snapIndicator.style.cssText = `
            position: absolute;
            border: 2px dashed #007bff;
            background: rgba(0, 123, 255, 0.1);
            pointer-events: none;
            display: none;
            z-index: 999;
        `;
        document.body.appendChild(this.snapIndicator);
    }

    snapToGrid(value) {
        return Math.round(value / this.gridSize) * this.gridSize;
    }

    createWidget(id, config) {
        const widget = new Widget(id, config, this);
        this.widgets.set(id, widget);
        return widget;
    }

    removeWidget(id) {
        const widget = this.widgets.get(id);
        if (widget) {
            widget.destroy();
            this.widgets.delete(id);
        }
    }

    showSnapIndicator(x, y, width, height) {
        this.snapIndicator.style.left = x + 'px';
        this.snapIndicator.style.top = y + 'px';
        this.snapIndicator.style.width = width + 'px';
        this.snapIndicator.style.height = height + 'px';
        this.snapIndicator.style.display = 'block';
    }

    hideSnapIndicator() {
        this.snapIndicator.style.display = 'none';
    }

    setupGlobalEventHandlers() {
        // Global mouse move for dragging and resizing
        document.addEventListener('mousemove', (e) => {
            if (this.draggedWidget) {
                this.handleWidgetDrag(e);
            } else if (this.resizing) {
                this.handleWidgetResize(e);
            }
        });

        // Global mouse up
        document.addEventListener('mouseup', () => {
            if (this.draggedWidget) {
                this.endWidgetDrag();
            } else if (this.resizing) {
                this.endWidgetResize();
            }
        });

        // Prevent text selection during operations
        document.addEventListener('selectstart', (e) => {
            if (this.draggedWidget || this.resizing) {
                e.preventDefault();
            }
        });
    }

    startWidgetDrag(widget, e) {
        this.draggedWidget = widget;
        const rect = widget.element.getBoundingClientRect();
        const container = document.querySelector('.grid-container').getBoundingClientRect();

        this.dragOffset.x = e.clientX - rect.left;
        this.dragOffset.y = e.clientY - rect.top;

        widget.element.classList.add('dragging');
        document.body.style.cursor = 'grabbing';
    }

    handleWidgetDrag(e) {
        if (!this.draggedWidget) return;

        const containerRect = document.querySelector('.grid-container').getBoundingClientRect();
        let x = e.clientX - containerRect.left - this.dragOffset.x;
        let y = e.clientY - containerRect.top - this.dragOffset.y;

        x = this.snapToGrid(x);
        y = this.snapToGrid(y);

        const maxX = containerRect.width - this.draggedWidget.element.offsetWidth;
        const maxY = containerRect.height - this.draggedWidget.element.offsetHeight;
        x = Math.max(0, Math.min(x, maxX));
        y = Math.max(0, Math.min(y, maxY));

        this.draggedWidget.setPosition(x, y);
        this.showSnapIndicator(x, y, this.draggedWidget.element.offsetWidth, this.draggedWidget.element.offsetHeight);
    }

    endWidgetDrag() {
        if (this.draggedWidget) {
            this.draggedWidget.element.classList.remove('dragging');
            document.body.style.cursor = '';
            this.hideSnapIndicator();
            this.draggedWidget.onMoved();
            this.draggedWidget = null;
        }
    }

    startWidgetResize(widget, e, direction) {
        this.resizing = { widget, direction, startX: e.clientX, startY: e.clientY };
        document.body.style.cursor = this.getResizeCursor(direction);
    }

    handleWidgetResize(e) {
        if (!this.resizing) return;

        const { widget, direction, startX, startY } = this.resizing;
        const deltaX = e.clientX - startX;
        const deltaY = e.clientY - startY;

        const currentRect = widget.element.getBoundingClientRect();
        let newWidth = currentRect.width;
        let newHeight = currentRect.height;

        if (direction.includes('right')) {
            newWidth = Math.max(widget.config.minWidth || 200, newWidth + deltaX);
        }
        if (direction.includes('bottom')) {
            newHeight = Math.max(widget.config.minHeight || 150, newHeight + deltaY);
        }

        newWidth = this.snapToGrid(newWidth);
        newHeight = this.snapToGrid(newHeight);

        widget.setSize(newWidth, newHeight);
        this.resizing.startX = e.clientX;
        this.resizing.startY = e.clientY;
    }

    endWidgetResize() {
        if (this.resizing) {
            document.body.style.cursor = '';
            this.resizing.widget.onResized();
            this.resizing = null;
        }
    }

    getResizeCursor(direction) {
        const cursors = {
            'bottom-right': 'nw-resize',
            'bottom': 's-resize',
            'right': 'e-resize'
        };
        return cursors[direction] || 'default';
    }

    // Parameter binding system
    bindParameter(paramId, targetWaveId) {
        this.parameterBindings.set(paramId, targetWaveId);

        // Send to server
        fetch('/api/bind', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                parameter_id: paramId,
                target_wave: targetWaveId
            })
        });
    }

    getParameterBinding(paramId) {
        return this.parameterBindings.get(paramId);
    }

    setupCanvasDropTarget() {
        const canvas = document.querySelector('.grid-container');

        // Use capture phase to catch events before they reach widgets
        canvas.addEventListener('dragover', (e) => {
            // Check if we're dragging a widget template
            if (e.dataTransfer.types.includes('text/plain')) {
                e.preventDefault();
                e.stopPropagation();
                e.dataTransfer.dropEffect = 'copy';
                canvas.classList.add('drag-active');
            }
        }, true);

        canvas.addEventListener('dragleave', (e) => {
            // Only remove highlight if we're actually leaving the canvas
            const rect = canvas.getBoundingClientRect();
            if (e.clientX < rect.left || e.clientX > rect.right ||
                e.clientY < rect.top || e.clientY > rect.bottom) {
                canvas.classList.remove('drag-active');
            }
        }, true);

        canvas.addEventListener('drop', (e) => {
            e.preventDefault();
            e.stopPropagation();
            canvas.classList.remove('drag-active');

            try {
                const dataText = e.dataTransfer.getData('text/plain');
                if (!dataText) return;

                const data = JSON.parse(dataText);
                console.log('Drop data received:', data);

                if (data.type === 'widget_template') {
                    this.createWidgetFromTemplate(data, e.clientX, e.clientY);
                }
            } catch (error) {
                console.error('Invalid drop data:', error);
            }
        }, true);
    }

    createWidgetFromTemplate(template, x, y) {
        console.log(`Creating widget from template: ${template.widgetType}`);

        // Calculate position relative to canvas
        const canvas = document.querySelector('.grid-container');
        const canvasRect = canvas.getBoundingClientRect();
        const relativeX = x - canvasRect.left;
        const relativeY = y - canvasRect.top;

        // Snap to grid
        const snappedX = Math.round(relativeX / this.gridSize) * this.gridSize;
        const snappedY = Math.round(relativeY / this.gridSize) * this.gridSize;

        let newWidget;

        try {
            switch (template.widgetType) {
                case 'chart':
                    newWidget = new ChartWidget(this, { x: snappedX, y: snappedY });
                    break;
                case 'parameter':
                    // Ask user for wave ID
                    const waveId = prompt('Enter wave ID (e.g., wave1, wave2):') || 'wave1';
                    newWidget = new ParameterWidget(this, waveId, { x: snappedX, y: snappedY });
                    break;
                case 'single-parameter':
                    // Create empty single parameter widget
                    newWidget = new SingleParameterWidget(this, null, null, { x: snappedX, y: snappedY });
                    break;
                case 'variable-list':
                    newWidget = new VariableListWidget(this, { x: snappedX, y: snappedY });
                    break;
                case 'number-display':
                    newWidget = new NumberDisplayWidget(this, 'wave1', { x: snappedX, y: snappedY });
                    break;
                default:
                    console.warn('Unknown widget type:', template.widgetType);
                    return null;
            }

            // Add appear animation
            if (newWidget && newWidget.widget) {
                newWidget.widget.element.classList.add('widget-appear');
                setTimeout(() => {
                    newWidget.widget.element.classList.remove('widget-appear');
                }, 300);

                console.log(`Successfully created ${template.widgetName} at (${snappedX}, ${snappedY})`);
            } else {
                console.error('Failed to create widget - no widget object returned');
            }

            return newWidget;
        } catch (error) {
            console.error('Error creating widget:', error);
            return null;
        }
    }


    setFocusedWidget(widget) {
        // Remove focus from previous widget
        if (this.focusedWidget) {
            this.focusedWidget.element.style.outline = '';
        }

        // Set new focused widget
        this.focusedWidget = widget;
        if (widget) {
            widget.element.style.outline = '2px solid #007bff';
        }
    }

    copyFocusedWidget() {
        if (!this.focusedWidget) {
            console.log('No widget focused for copying');
            return;
        }

        try {
            // Get the widget's current position
            const rect = this.focusedWidget.element.getBoundingClientRect();
            const canvas = document.querySelector('.grid-container');
            const canvasRect = canvas.getBoundingClientRect();

            // Calculate new position (offset by grid size)
            const currentX = rect.left - canvasRect.left;
            const currentY = rect.top - canvasRect.top;
            const newX = currentX + this.gridSize * 2;
            const newY = currentY + this.gridSize * 2;

            // Find the widget's wrapper object
            let widgetWrapper = null;
            let copyMethod = null;

            // Check all global widget references
            if (window.chartWidget && window.chartWidget.widget === this.focusedWidget) {
                widgetWrapper = window.chartWidget;
                copyMethod = () => new ChartWidget(this, { x: newX, y: newY });
            } else if (window.variableListWidget && window.variableListWidget.widget === this.focusedWidget) {
                widgetWrapper = window.variableListWidget;
                copyMethod = () => new VariableListWidget(this, { x: newX, y: newY });
            } else if (window.toolboxWidget && window.toolboxWidget.widget === this.focusedWidget) {
                widgetWrapper = window.toolboxWidget;
                copyMethod = () => new ToolBoxWidget(this, { x: newX, y: newY });
            } else {
                // Check parameter widgets
                if (window.parameterWidgets) {
                    for (const [waveId, widget] of window.parameterWidgets) {
                        if (widget.widget === this.focusedWidget) {
                            widgetWrapper = widget;
                            copyMethod = () => new ParameterWidget(this, waveId, { x: newX, y: newY });
                            break;
                        }
                    }
                }

                // Check single parameter widgets
                if (!copyMethod && window.singleParameterWidgets) {
                    for (const [key, widget] of window.singleParameterWidgets) {
                        if (widget.widget === this.focusedWidget) {
                            widgetWrapper = widget;
                            copyMethod = () => new SingleParameterWidget(this, widget.waveId, widget.paramName, {
                                x: newX,
                                y: newY
                            });
                            break;
                        }
                    }
                }
            }

            if (copyMethod) {
                const newWidget = copyMethod();

                // Copy parameters if applicable
                if (widgetWrapper && widgetWrapper.getParameters) {
                    const params = widgetWrapper.getParameters();
                    if (newWidget.setParameter) {
                        Object.entries(params).forEach(([key, value]) => {
                            newWidget.setParameter(key, value);
                        });
                    }
                }

                // Add appear animation
                if (newWidget && newWidget.widget) {
                    newWidget.widget.element.classList.add('widget-appear');
                    setTimeout(() => {
                        newWidget.widget.element.classList.remove('widget-appear');
                    }, 300);
                }

                console.log('Widget copied successfully');
            } else {
                console.warn('Could not find copy method for focused widget');
            }
        } catch (error) {
            console.error('Error copying widget:', error);
        }
    }
}

class Widget {
    constructor(id, config, system) {
        this.id = id;
        this.config = config;
        this.system = system;
        this.element = null;
        this.content = null;
        this.header = null;

        this.createElement();
        this.setupEventHandlers();
    }

    createElement() {
        this.element = document.createElement('div');
        this.element.className = 'widget';
        this.element.id = this.id;
        this.element.style.cssText = `
            position: absolute;
            background: white;
            border: 2px solid #ccc;
            border-radius: 8px;
            box-shadow: 0 4px 8px rgba(0,0,0,0.1);
            z-index: 10;
            min-width: ${this.config.minWidth || 200}px;
            min-height: ${this.config.minHeight || 150}px;
        `;

        // Header
        this.header = document.createElement('div');
        this.header.className = 'widget-header';
        this.header.style.cssText = `
            background: #f8f9fa;
            padding: 8px 12px;
            border-bottom: 1px solid #e0e0e0;
            border-radius: 6px 6px 0 0;
            font-weight: bold;
            color: #333;
            cursor: move;
            user-select: none;
            display: flex;
            justify-content: space-between;
            align-items: center;
        `;
        this.header.innerHTML = `
            <span>${this.config.title || 'Widget'}</span>
            <div class="widget-controls">
                <button class="widget-copy" style="background:none;border:none;color:#666;cursor:pointer;font-size:12px;margin-right:4px;">[copy]</button>
                <button class="widget-close" style="background:none;border:none;color:#666;cursor:pointer;font-size:16px;">[X]</button>
            </div>
        `;

        // Content
        this.content = document.createElement('div');
        this.content.className = 'widget-content';
        this.content.style.cssText = `
            padding: 15px;
            height: calc(100% - 40px);
            overflow: auto;
        `;

        // Resize handles
        this.createResizeHandles();

        this.element.appendChild(this.header);
        this.element.appendChild(this.content);

        // Set initial position and size
        this.setPosition(this.config.x || 0, this.config.y || 0);
        this.setSize(this.config.width || 300, this.config.height || 200);

        document.querySelector('.grid-container').appendChild(this.element);
    }

    createResizeHandles() {
        const handles = ['bottom-right', 'bottom', 'right'];

        handles.forEach(direction => {
            const handle = document.createElement('div');
            handle.className = `resize-handle resize-${direction}`;
            handle.style.cssText = `
                position: absolute;
                background: transparent;
                cursor: ${this.system.getResizeCursor(direction)};
            `;

            switch (direction) {
                case 'bottom-right':
                    handle.style.cssText += 'bottom: 0; right: 0; width: 12px; height: 12px;';
                    break;
                case 'bottom':
                    handle.style.cssText += 'bottom: 0; left: 0; right: 0; height: 6px;';
                    break;
                case 'right':
                    handle.style.cssText += 'top: 0; right: 0; bottom: 0; width: 6px;';
                    break;
            }

            handle.addEventListener('mousedown', (e) => {
                e.stopPropagation();
                this.system.startWidgetResize(this, e, direction);
            });

            this.element.appendChild(handle);
        });
    }

    setupEventHandlers() {
        // Dragging and button handling
        this.header.addEventListener('mousedown', (e) => {
            if (e.target.classList.contains('widget-close')) {
                this.destroy();
                return;
            }
            if (e.target.classList.contains('widget-copy')) {
                this.system.setFocusedWidget(this);
                this.system.copyFocusedWidget();
                return;
            }
            this.system.startWidgetDrag(this, e);
        });

        // Hover effects
        this.element.addEventListener('mouseenter', () => {
            if (!this.system.draggedWidget && !this.system.resizing) {
                this.element.style.borderColor = '#007bff';
                this.element.style.boxShadow = '0 6px 12px rgba(0,0,0,0.15)';
            }
        });

        this.element.addEventListener('mouseleave', () => {
            if (!this.system.draggedWidget && !this.system.resizing) {
                this.element.style.borderColor = '#ccc';
                this.element.style.boxShadow = '0 4px 8px rgba(0,0,0,0.1)';
            }
        });

        // Focus on click
        this.element.addEventListener('click', (e) => {
            if (!this.system.draggedWidget && !this.system.resizing) {
                this.system.setFocusedWidget(this);
            }
        });

        // Double-click to reset
        this.element.addEventListener('dblclick', () => {
            this.setPosition(this.config.x || 0, this.config.y || 0);
            this.setSize(this.config.width || 300, this.config.height || 200);
            this.onMoved();
            this.onResized();
        });
    }

    setPosition(x, y) {
        this.element.style.left = x + 'px';
        this.element.style.top = y + 'px';
    }

    setSize(width, height) {
        this.element.style.width = width + 'px';
        this.element.style.height = height + 'px';
    }

    getContent() {
        return this.content;
    }

    // Override these methods in subclasses
    onMoved() {
        if (this.config.onMoved) {
            this.config.onMoved();
        }
    }

    onResized() {
        if (this.config.onResized) {
            this.config.onResized();
        }
    }

    destroy() {
        if (this.element && this.element.parentNode) {
            this.element.parentNode.removeChild(this.element);
        }
        this.system.widgets.delete(this.id);

        if (this.config.onDestroy) {
            this.config.onDestroy();
        }
    }
}

// Export for use in other modules
window.WidgetSystem = WidgetSystem;
window.Widget = Widget;