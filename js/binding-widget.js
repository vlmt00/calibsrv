// Parameter Binding Management Widget
class BindingWidget {
    constructor(widgetSystem, config = {}) {
        this.widgetSystem = widgetSystem;
        this.config = {
            title: 'Parameter Bindings',
            x: 40,
            y: 300,
            width: 320,
            height: 160,
            minWidth: 300,
            minHeight: 150,
            ...config
        };

        this.bindings = new Map();
        this.availableWaves = new Map();

        this.createWidget();
        this.createBindingInterface();
        this.loadData();
        this.startUpdates();
    }

    createWidget() {
        this.widget = this.widgetSystem.createWidget('bindingWidget', {
            ...this.config,
            onDestroy: () => this.onDestroy()
        });

        this.widget.getContent().style.cssText += `
            display: flex;
            flex-direction: column;
            gap: 10px;
            font-size: 14px;
        `;
    }

    createBindingInterface() {
        const content = this.widget.getContent();

        // Header section
        const header = document.createElement('div');
        header.style.cssText = `
            background: #f0f8ff;
            padding: 8px;
            border-radius: 4px;
            border: 1px solid #d0e8ff;
            margin-bottom: 10px;
        `;
        header.innerHTML = `
            <strong>Drag & Drop Parameter Binding</strong><br>
            <small>Drag parameters from control widgets to create bindings</small>
        `;
        content.appendChild(header);

        // Current bindings list
        this.bindingsList = document.createElement('div');
        this.bindingsList.style.cssText = `
            flex: 1;
            border: 1px solid #e0e0e0;
            border-radius: 4px;
            padding: 8px;
            background: #fafafa;
            overflow-y: auto;
            min-height: 150px;
        `;
        content.appendChild(this.bindingsList);

        // Drop zone for new bindings
        this.createDropZone();

        // Listen for binding events
        this.setupBindingEventListeners();

        // Control buttons
        this.createControlButtons();
    }

    createDropZone() {
        const content = this.widget.getContent();

        this.dropZone = document.createElement('div');
        this.dropZone.style.cssText = `
            border: 2px dashed #007bff;
            border-radius: 6px;
            padding: 20px;
            text-align: center;
            background: #f0f8ff;
            color: #007bff;
            font-weight: 500;
            transition: all 0.3s ease;
            cursor: pointer;
        `;
        this.dropZone.innerHTML = `
            Drop parameters here to create bindings<br>
            <small>Or click to manage existing bindings</small>
        `;

        this.setupDropZone();
        content.appendChild(this.dropZone);
    }

    setupBindingEventListeners() {
        // Listen for binding creation events from individual parameter widgets
        window.addEventListener('bindingCreated', (e) => {
            const { bindingId, source, target } = e.detail;

            this.bindings.set(bindingId, {
                source: source,
                target: target.fullName,
                created: new Date()
            });

            this.updateBindingsList();
            console.log('Binding widget registered new binding:', bindingId);
        });
    }

    setupDropZone() {
        this.dropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
            this.dropZone.style.borderColor = '#28a745';
            this.dropZone.style.background = '#f0fff4';
            this.dropZone.style.color = '#28a745';
        });

        this.dropZone.addEventListener('dragleave', () => {
            this.resetDropZoneStyle();
        });

        this.dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            this.resetDropZoneStyle();

            try {
                const data = JSON.parse(e.dataTransfer.getData('text/plain'));
                if (data.type === 'parameter') {
                    this.showBindingDialog(data);
                }
            } catch (error) {
                console.error('Invalid drop data:', error);
            }
        });
    }

    resetDropZoneStyle() {
        this.dropZone.style.borderColor = '#007bff';
        this.dropZone.style.background = '#f0f8ff';
        this.dropZone.style.color = '#007bff';
    }

    showBindingDialog(sourceParam) {
        // Create modal dialog for binding selection
        const overlay = document.createElement('div');
        overlay.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0, 0, 0, 0.5);
            z-index: 10000;
            display: flex;
            align-items: center;
            justify-content: center;
        `;

        const dialog = document.createElement('div');
        dialog.style.cssText = `
            background: white;
            padding: 20px;
            border-radius: 8px;
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
            max-width: 400px;
            width: 90%;
        `;

        dialog.innerHTML = `
            <h3 style="margin-top: 0;">Create Parameter Binding</h3>
            <p>Source: <strong>${sourceParam.waveId}.${sourceParam.paramName}</strong></p>
            <p>Current Value: <strong>${sourceParam.value}</strong></p>
            <hr>
            <label>Bind to wave:</label>
            <select id="targetWave" style="width: 100%; padding: 8px; margin: 8px 0;">
                ${Array.from(this.availableWaves.keys()).map(waveId =>
                    `<option value="${waveId}">${this.availableWaves.get(waveId)}</option>`
                ).join('')}
            </select>
            <br><br>
            <button id="createBinding" style="background: #007bff; color: white; border: none; padding: 8px 16px; border-radius: 4px; margin-right: 8px;">Create Binding</button>
            <button id="cancelBinding" style="background: #6c757d; color: white; border: none; padding: 8px 16px; border-radius: 4px;">Cancel</button>
        `;

        document.body.appendChild(overlay);
        overlay.appendChild(dialog);

        // Event handlers
        dialog.querySelector('#createBinding').addEventListener('click', () => {
            const targetWave = dialog.querySelector('#targetWave').value;
            this.createBinding(sourceParam, targetWave);
            document.body.removeChild(overlay);
        });

        dialog.querySelector('#cancelBinding').addEventListener('click', () => {
            document.body.removeChild(overlay);
        });

        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) {
                document.body.removeChild(overlay);
            }
        });
    }

    createBinding(sourceParam, targetWave) {
        const bindingId = `${sourceParam.waveId}_${sourceParam.paramName}_to_${targetWave}`;

        // Send to server
        fetch('/api/bind', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                parameter_id: bindingId,
                target_wave: targetWave
            })
        }).then(response => {
            if (response.ok) {
                this.bindings.set(bindingId, {
                    source: sourceParam,
                    target: targetWave,
                    created: new Date()
                });
                this.updateBindingsList();
            }
        }).catch(error => {
            console.error('Error creating binding:', error);
        });
    }

    createControlButtons() {
        const content = this.widget.getContent();

        const buttonContainer = document.createElement('div');
        buttonContainer.style.cssText = `
            display: flex;
            gap: 8px;
            margin-top: 10px;
        `;

        const refreshBtn = document.createElement('button');
        refreshBtn.textContent = 'Refresh';
        refreshBtn.style.cssText = `
            background: #28a745;
            color: white;
            border: none;
            padding: 6px 12px;
            border-radius: 4px;
            cursor: pointer;
            font-size: 12px;
        `;
        refreshBtn.addEventListener('click', () => this.loadData());

        const clearBtn = document.createElement('button');
        clearBtn.textContent = 'Clear All';
        clearBtn.style.cssText = `
            background: #dc3545;
            color: white;
            border: none;
            padding: 6px 12px;
            border-radius: 4px;
            cursor: pointer;
            font-size: 12px;
        `;
        clearBtn.addEventListener('click', () => this.clearAllBindings());

        buttonContainer.appendChild(refreshBtn);
        buttonContainer.appendChild(clearBtn);
        content.appendChild(buttonContainer);
    }

    updateBindingsList() {
        this.bindingsList.innerHTML = '';

        if (this.bindings.size === 0) {
            this.bindingsList.innerHTML = `
                <div style="text-align: center; color: #666; padding: 20px;">
                    No parameter bindings yet.<br>
                    <small>Drag parameters from control widgets to create bindings.</small>
                </div>
            `;
            return;
        }

        const title = document.createElement('div');
        title.textContent = `Active Bindings (${this.bindings.size})`;
        title.style.cssText = 'font-weight: bold; margin-bottom: 8px; color: #333;';
        this.bindingsList.appendChild(title);

        for (const [bindingId, binding] of this.bindings) {
            const item = document.createElement('div');
            item.style.cssText = `
                background: white;
                border: 1px solid #e0e0e0;
                border-radius: 4px;
                padding: 8px;
                margin-bottom: 6px;
                display: flex;
                justify-content: space-between;
                align-items: center;
                font-size: 12px;
            `;

            const info = document.createElement('div');
            info.innerHTML = `
                <strong>${binding.source.waveId}.${binding.source.paramName}</strong> → <strong>${binding.target}</strong><br>
                <small style="color: #666;">Created: ${binding.created.toLocaleTimeString()}</small>
            `;

            const removeBtn = document.createElement('button');
            removeBtn.textContent = '[X]';
            removeBtn.style.cssText = `
                background: #dc3545;
                color: white;
                border: none;
                border-radius: 50%;
                width: 20px;
                height: 20px;
                cursor: pointer;
                font-size: 12px;
                display: flex;
                align-items: center;
                justify-content: center;
            `;
            removeBtn.addEventListener('click', () => this.removeBinding(bindingId));

            item.appendChild(info);
            item.appendChild(removeBtn);
            this.bindingsList.appendChild(item);
        }
    }

    removeBinding(bindingId) {
        this.bindings.delete(bindingId);
        this.updateBindingsList();

        // Optionally send to server to remove binding
        // Implementation depends on server-side binding removal API
    }

    clearAllBindings() {
        if (confirm('Clear all parameter bindings?')) {
            this.bindings.clear();
            this.updateBindingsList();
        }
    }

    async loadData() {
        try {
            // Load available waves
            const waveResponse = await fetch('/api/sinewave');
            const waveData = await waveResponse.json();

            this.availableWaves.clear();
            for (const [waveId, wave] of Object.entries(waveData.waves)) {
                this.availableWaves.set(waveId, wave.name);
            }

            // Load parameter bindings
            const paramResponse = await fetch('/api/parameters');
            const paramData = await paramResponse.json();

            if (paramData.bindings) {
                this.bindings.clear();
                for (const [bindingId, targetWave] of Object.entries(paramData.bindings)) {
                    // Parse binding ID to extract source info
                    const parts = bindingId.split('_');
                    if (parts.length >= 4) {
                        this.bindings.set(bindingId, {
                            source: {
                                waveId: parts[0],
                                paramName: parts[1]
                            },
                            target: targetWave,
                            created: new Date() // Server should provide this
                        });
                    }
                }
            }

            this.updateBindingsList();
        } catch (error) {
            console.error('Error loading binding data:', error);
        }
    }

    startUpdates() {
        // Refresh binding list periodically
        this.updateInterval = setInterval(() => {
            this.loadData();
        }, 5000);
    }

    onDestroy() {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
        }
    }

    // Public methods
    getBindings() {
        return new Map(this.bindings);
    }

    hasBinding(paramId) {
        return this.bindings.has(paramId);
    }
}

// Export for use in main application
window.BindingWidget = BindingWidget;