// ToolBox Widget for creating new widgets via drag and drop
class ToolBoxWidget {
    constructor(widgetSystem, config = {}) {
        this.widgetSystem = widgetSystem;
        this.config = {
            title: 'ToolBox',
            x: 40,
            y: 40,
            width: 320,
            height: 240,
            minWidth: 280,
            minHeight: 200,
            ...config
        };

        this.availableWidgets = [
            {
                type: 'chart',
                name: 'Chart Widget',
                description: 'Multi-wave chart display',
                icon: '[Chart]',
                className: 'ChartWidget'
            },
            {
                type: 'parameter',
                name: 'Parameter Widget',
                description: 'Wave parameter controls',
                icon: '[Param]',
                className: 'ParameterWidget'
            },
            {
                type: 'single-parameter',
                name: 'Single Parameter Widget',
                description: 'Individual parameter control',
                icon: '[Single]',
                className: 'SingleParameterWidget'
            },
            {
                type: 'variable-list',
                name: 'Variable List',
                description: 'Available variables',
                icon: '[List]',
                className: 'VariableListWidget'
            },
            {
                type: 'number-display',
                name: 'Number Display',
                description: 'Display numeric values',
                icon: '[Number]',
                className: 'NumberDisplayWidget'
            }
        ];

        this.createWidget();
        this.createToolboxContent();
    }

    createWidget() {
        this.widget = this.widgetSystem.createWidget('toolboxWidget', {
            ...this.config,
            onDestroy: () => this.onDestroy()
        });

        this.widget.getContent().style.cssText += `
            display: flex;
            flex-direction: column;
            gap: 8px;
            font-size: 14px;
        `;
    }

    createToolboxContent() {
        const content = this.widget.getContent();

        // Instructions
        const instructions = document.createElement('div');
        instructions.style.cssText = `
            background: #f8f9fa;
            padding: 8px;
            border-radius: 4px;
            border: 1px solid #e0e0e0;
            font-size: 12px;
            text-align: center;
            color: #666;
        `;
        instructions.textContent = 'Drag widgets to canvas to create them';
        content.appendChild(instructions);

        // Widget list container
        this.widgetContainer = document.createElement('div');
        this.widgetContainer.style.cssText = `
            flex: 1;
            overflow-y: auto;
            gap: 4px;
            display: flex;
            flex-direction: column;
        `;
        content.appendChild(this.widgetContainer);

        this.createWidgetItems();
    }

    createWidgetItems() {
        this.availableWidgets.forEach(widgetInfo => {
            const item = document.createElement('div');
            item.style.cssText = `
                background: white;
                border: 1px solid #ddd;
                border-radius: 4px;
                padding: 8px;
                margin-bottom: 4px;
                cursor: grab;
                transition: all 0.2s ease;
                display: flex;
                align-items: center;
                gap: 8px;
            `;

            item.innerHTML = `
                <div style="font-size: 20px;">${widgetInfo.icon}</div>
                <div style="flex: 1;">
                    <div style="font-weight: bold; font-size: 12px;">${widgetInfo.name}</div>
                    <div style="font-size: 10px; color: #666;">${widgetInfo.description}</div>
                </div>
            `;

            // Make draggable
            this.makeWidgetDraggable(item, widgetInfo);

            // Visual feedback
            item.addEventListener('mouseenter', () => {
                item.style.borderColor = '#007bff';
                item.style.backgroundColor = '#f0f8ff';
            });

            item.addEventListener('mouseleave', () => {
                item.style.borderColor = '#ddd';
                item.style.backgroundColor = 'white';
            });

            this.widgetContainer.appendChild(item);
        });
    }

    makeWidgetDraggable(element, widgetInfo) {
        element.draggable = true;

        element.addEventListener('dragstart', (e) => {
            element.style.cursor = 'grabbing';
            element.style.borderColor = '#28a745';
            element.style.backgroundColor = '#f0fff4';

            e.dataTransfer.setData('text/plain', JSON.stringify({
                type: 'widget_template',
                widgetType: widgetInfo.type,
                widgetName: widgetInfo.name,
                className: widgetInfo.className,
                icon: widgetInfo.icon
            }));
            e.dataTransfer.effectAllowed = 'copy';
        });

        element.addEventListener('dragend', () => {
            element.style.cursor = 'grab';
            element.style.borderColor = '#ddd';
            element.style.backgroundColor = 'white';
        });
    }

    onDestroy() {
        console.log('ToolBox widget destroyed');
    }

    // Public methods
    getAvailableWidgets() {
        return [...this.availableWidgets];
    }

    addWidgetType(widgetInfo) {
        this.availableWidgets.push(widgetInfo);
        this.widgetContainer.innerHTML = '';
        this.createWidgetItems();
    }
}

// Export for use in main application
window.ToolBoxWidget = ToolBoxWidget;