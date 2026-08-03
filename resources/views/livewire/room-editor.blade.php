<div x-data="roomEditor" class="flex flex-col h-screen">
    {{-- Toolbar --}}
    <div class="flex items-center gap-3 px-4 py-3 bg-white border-b border-gray-200 shadow-sm">
        <h1 class="text-lg font-semibold text-gray-800 mr-4">Éditeur de salle</h1>

        <button
            @click="addWall()"
            class="px-4 py-2 text-sm font-medium text-white bg-slate-600 rounded-lg hover:bg-slate-700 active:bg-slate-800 transition-colors"
        >
            + Mur
        </button>

        <button
            @click="addRack()"
            class="px-4 py-2 text-sm font-medium text-white bg-amber-500 rounded-lg hover:bg-amber-600 active:bg-amber-700 transition-colors"
        >
            + Rack
        </button>

        <button
            @click="removeSelected()"
            x-show="hasSelection"
            x-transition
            class="px-4 py-2 text-sm font-medium text-white bg-red-500 rounded-lg hover:bg-red-600 active:bg-red-700 transition-colors"
        >
            Supprimer
        </button>

        {{-- Info sélection --}}
        <div x-show="hasSelection" x-transition class="ml-auto flex items-center gap-2 text-sm text-gray-600">
            <span x-text="selectedType === 'wall' ? 'Mur' : 'Rack'" class="font-medium"></span>
            <span>—</span>
            <span x-text="selectedRotation + '°'"></span>
        </div>
    </div>

    <div class="flex flex-1 overflow-hidden">
        {{-- Canvas --}}
        <div class="flex-1 relative overflow-hidden">
            <canvas
                x-ref="canvas"
                class="block w-full h-full"
                style="touch-action: none;"
            ></canvas>
        </div>

        {{-- Panneau latéral propriétés --}}
        <div
            x-show="hasSelection"
            x-transition:enter="transition ease-out duration-200"
            x-transition:enter-start="translate-x-full"
            x-transition:enter-end="translate-x-0"
            x-transition:leave="transition ease-in duration-150"
            x-transition:leave-start="translate-x-0"
            x-transition:leave-end="translate-x-full"
            class="w-64 bg-white border-l border-gray-200 shadow-sm flex flex-col"
        >
            <div class="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
                <div>
                    <h2 class="text-sm font-semibold text-gray-800">Propriétés</h2>
                    <p class="text-xs text-gray-500 mt-0.5" x-text="selectedType === 'wall' ? 'Mur' : 'Rack'"></p>
                </div>
                <button
                    @click="toggleUnit()"
                    class="px-2 py-1 text-xs font-medium border border-gray-300 rounded-md hover:bg-gray-100 active:bg-gray-200 transition-colors"
                    x-text="unit === 'm' ? 'Mètres' : 'Pixels'"
                ></button>
            </div>

            <div class="px-4 py-4 flex flex-col gap-4">
                {{-- Position --}}
                <div class="grid grid-cols-2 gap-2">
                    <label class="flex flex-col gap-1">
                        <span class="text-xs font-medium text-gray-600" x-text="'X (' + unitLabel + ')'"></span>
                        <input
                            type="number"
                            x-model.number="selectedX"
                            @input="applyProperties()"
                            :step="inputStep"
                            class="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        >
                    </label>
                    <label class="flex flex-col gap-1">
                        <span class="text-xs font-medium text-gray-600" x-text="'Y (' + unitLabel + ')'"></span>
                        <input
                            type="number"
                            x-model.number="selectedY"
                            @input="applyProperties()"
                            :step="inputStep"
                            class="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        >
                    </label>
                </div>

                {{-- Largeur --}}
                <label class="flex flex-col gap-1">
                    <span class="text-xs font-medium text-gray-600" x-text="'Largeur (' + unitLabel + ')'"></span>
                    <input
                        type="number"
                        x-model.number="selectedLargeur"
                        @input="applyProperties()"
                        :min="unit === 'm' ? 0.1 : 10"
                        :step="inputStep"
                        class="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    >
                </label>

                {{-- Longueur --}}
                <label class="flex flex-col gap-1">
                    <span class="text-xs font-medium text-gray-600" x-text="'Longueur (' + unitLabel + ')'"></span>
                    <input
                        type="number"
                        x-model.number="selectedLongueur"
                        @input="applyProperties()"
                        :min="unit === 'm' ? 0.1 : 10"
                        :step="inputStep"
                        class="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    >
                </label>

                {{-- Rotation --}}
                <label class="flex flex-col gap-1">
                    <span class="text-xs font-medium text-gray-600">Rotation (°)</span>
                    <input
                        type="number"
                        x-model.number="selectedRotation"
                        @input="applyProperties()"
                        min="0"
                        max="359"
                        step="90"
                        class="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    >
                </label>
            </div>

            {{-- Actions --}}
            <div class="mt-auto px-4 py-4 border-t border-gray-200 flex flex-col gap-2">
                <button
                    @click="duplicateSelected()"
                    class="w-full px-4 py-2 text-sm font-medium text-white bg-blue-500 rounded-lg hover:bg-blue-600 active:bg-blue-700 transition-colors"
                >
                    Dupliquer
                </button>
                <button
                    @click="removeSelected()"
                    class="w-full px-4 py-2 text-sm font-medium text-white bg-red-500 rounded-lg hover:bg-red-600 active:bg-red-700 transition-colors"
                >
                    Supprimer
                </button>
            </div>
        </div>
    </div>
</div>
