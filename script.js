document.addEventListener('DOMContentLoaded', () => {
    // Elements
    const recordBtn = document.getElementById('record-btn');
    const recordingIndicator = document.getElementById('recording-indicator');
    const transcriptionText = document.getElementById('transcription-text');
    const playBtn = document.getElementById('play-btn');
    const languageSelect = document.getElementById('language');
    const speechRate = document.getElementById('speech-rate');
    const speechVolume = document.getElementById('speech-volume');
    const emotionText = document.getElementById('emotion-text');
    const emotionWave = document.getElementById('emotion-wave');
    const alertToggle = document.getElementById('alert-toggle');
    const historyList = document.getElementById('history-list');
    const clearHistoryBtn = document.getElementById('clear-history');
    const themeToggle = document.getElementById('theme-toggle');
    const themeIcon = document.querySelector('.theme-icon');
    const downloadBtn = document.getElementById('download-history');
    const copyBtn = document.getElementById('copy-transcription');
    
    // Add translation toggle
    const translationToggleContainer = document.createElement('div');
    translationToggleContainer.className = 'control-item';
    translationToggleContainer.innerHTML = `
        <label for="translation-toggle" class="toggle-label">
            Auto-Translate to Selected Language
            <input type="checkbox" id="translation-toggle" checked>
            <span class="toggle-switch"></span>
        </label>
    `;
    
    // Insert the translation toggle after language dropdown
    languageSelect.parentNode.insertAdjacentElement('afterend', translationToggleContainer);
    const translationToggle = document.getElementById('translation-toggle');
    
    // Add or update language options to include Indian languages
    function setupLanguageOptions() {
        // Clear existing options
        languageSelect.innerHTML = '';
        
        // Language options including Indian languages
        const languages = [
            { code: 'en-US', name: 'English (US)' },
            { code: 'en-IN', name: 'English (India)' },
            { code: 'hi-IN', name: 'Hindi' },
            { code: 'bn-IN', name: 'Bengali' },
            { code: 'ta-IN', name: 'Tamil' },
            { code: 'te-IN', name: 'Telugu' },
            { code: 'mr-IN', name: 'Marathi' },
            { code: 'gu-IN', name: 'Gujarati' },
            { code: 'kn-IN', name: 'Kannada' },
            { code: 'ml-IN', name: 'Malayalam' },
            { code: 'pa-IN', name: 'Punjabi' },
            { code: 'ur-IN', name: 'Urdu' },
            { code: 'or-IN', name: 'Odia' },
            { code: 'as-IN', name: 'Assamese' },
            { code: 'es-ES', name: 'Spanish' },
            { code: 'fr-FR', name: 'French' },
            { code: 'de-DE', name: 'German' },
            { code: 'it-IT', name: 'Italian' },
            { code: 'ja-JP', name: 'Japanese' },
            { code: 'zh-CN', name: 'Chinese (Simplified)' },
            { code: 'ar-SA', name: 'Arabic' },
            { code: 'ru-RU', name: 'Russian' }
        ];
        
        // Add options to select element
        languages.forEach(lang => {
            const option = document.createElement('option');
            option.value = lang.code;
            option.textContent = lang.name;
            languageSelect.appendChild(option);
        });
    }
    
    // Initialize language options
    setupLanguageOptions();

    // Map language codes to translation codes
    const translationCodeMap = {
        'en-US': 'en',
        'en-IN': 'en',
        'hi-IN': 'hi',
        'bn-IN': 'bn',
        'ta-IN': 'ta',
        'te-IN': 'te',
        'mr-IN': 'mr',
        'gu-IN': 'gu',
        'kn-IN': 'kn',
        'ml-IN': 'ml',
        'pa-IN': 'pa',
        'ur-IN': 'ur',
        'or-IN': 'or',
        'as-IN': 'as',
        'es-ES': 'es',
        'fr-FR': 'fr',
        'de-DE': 'de',
        'it-IT': 'it',
        'ja-JP': 'ja',
        'zh-CN': 'zh-CN',
        'ar-SA': 'ar',
        'ru-RU': 'ru'
    };

    // Speech Recognition Setup
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = true; // Keep recording until explicitly stopped
    recognition.interimResults = true;

    // Speech Synthesis Setup
    const synth = window.speechSynthesis;

    // State
    let isRecording = false;
    let currentText = '';
    let transcriptionHistory = JSON.parse(localStorage.getItem('transcriptionHistory')) || [];
    let interimTranscript = '';
    let finalTranscript = '';
    let originalLanguage = 'en-US'; // Default source language for translation
    let lastInterimTranslation = ''; // Store the last interim translation to reduce API calls
    let interimTranslationInProgress = false; // Flag to prevent multiple simultaneous translations
    let debounceTimer = null; // For debouncing interim translation requests
    
    // Set initial language
    recognition.lang = originalLanguage; // Always listen in English (or whatever language the user speaks in)
    
    // Load transcription history
    const loadHistory = () => {
        historyList.innerHTML = '';
        transcriptionHistory.forEach((entry, index) => {
            const li = document.createElement('li');
            li.className = 'history-item';
            li.innerHTML = `
                <div class="history-content">
                    <span class="history-time">${entry.time}</span>
                    <p class="history-text">${entry.text}</p>
                </div>
                <div class="history-actions">
                    <button class="play-history-btn" data-index="${index}" title="Play">🔊</button>
                    <button class="copy-history-btn" data-index="${index}" title="Copy">📋</button>
                    <button class="delete-history-btn" data-index="${index}" title="Delete">🗑️</button>
                </div>
            `;
            historyList.appendChild(li);
        });

        // Add event listeners to history item buttons
        document.querySelectorAll('.play-history-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const index = btn.getAttribute('data-index');
                const text = transcriptionHistory[index].text;
                speakText(text);
            });
        });
        
        document.querySelectorAll('.copy-history-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const index = btn.getAttribute('data-index');
                const text = transcriptionHistory[index].text;
                copyToClipboard(text);
            });
        });
        
        document.querySelectorAll('.delete-history-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const index = btn.getAttribute('data-index');
                transcriptionHistory.splice(index, 1);
                localStorage.setItem('transcriptionHistory', JSON.stringify(transcriptionHistory));
                loadHistory();
            });
        });
    };
    
    // Helper function to speak text
    const speakText = (text) => {
        synth.cancel(); // Stop any current speaking
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = languageSelect.value;
        utterance.rate = parseFloat(speechRate.value);
        utterance.volume = parseFloat(speechVolume.value);
        synth.speak(utterance);
    };
    
    // Helper function to copy text to clipboard
    const copyToClipboard = (text) => {
        navigator.clipboard.writeText(text)
            .then(() => {
                showNotification('Text copied to clipboard');
            })
            .catch(err => {
                console.error('Could not copy text: ', err);
                showNotification('Failed to copy text', 'error');
            });
    };
    
    // Translation function using Google Translate API
    async function translateText(text, targetLang) {
        if (!text || text.trim() === '') return '';
        
        try {
            // Get the language code for translation API
            const sourceLang = 'auto'; // Auto-detect source language
            const targetLangCode = translationCodeMap[targetLang] || targetLang.split('-')[0];
            
            // Use Google Translate API
            const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sourceLang}&tl=${targetLangCode}&dt=t&q=${encodeURIComponent(text)}`;
            
            const response = await fetch(url);
            const data = await response.json();
            
            // Extract the translated text
            let translatedText = '';
            if (data && data[0]) {
                data[0].forEach(item => {
                    if (item[0]) {
                        translatedText += item[0];
                    }
                });
            }
            
            return translatedText || text; // Return original if translation failed
        } catch (error) {
            console.error('Translation error:', error);
            showNotification('Translation failed. Using original text.', 'warning');
            return text; // Return original text on error
        }
    }
    
    // Debounced translation function for interim results
    async function translateInterimText(text, targetLang) {
        // Clear any existing timer
        if (debounceTimer) clearTimeout(debounceTimer);
        
        // Don't translate if empty or already in progress
        if (!text || text.trim() === '' || interimTranslationInProgress) {
            return lastInterimTranslation || '';
        }
        
        // Set a timer to translate after a short delay (300ms)
        return new Promise(resolve => {
            debounceTimer = setTimeout(async () => {
                // Only translate if the text is different enough from the last translation
                // This helps reduce unnecessary API calls
                if (text.length > lastInterimTranslation.length + 5 || 
                    !text.startsWith(lastInterimTranslation.substring(0, 10))) {
                    
                    interimTranslationInProgress = true;
                    try {
                        const translated = await translateText(text, targetLang);
                        lastInterimTranslation = translated;
                        interimTranslationInProgress = false;
                        resolve(translated);
                    } catch (error) {
                        interimTranslationInProgress = false;
                        resolve(text); // Fallback to original text
                    }
                } else {
                    resolve(lastInterimTranslation);
                }
            }, 300);
        });
    }
    
    // Show notification
    const showNotification = (message, type = 'success') => {
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.textContent = message;
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.classList.add('show');
        }, 10);
        
        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => {
                document.body.removeChild(notification);
            }, 300);
        }, 2000);
    };
    
    // Load history on startup
    loadHistory();
    
    // Language Change
    languageSelect.addEventListener('change', () => {
        // We don't change recognition.lang here anymore as we always listen in user's speaking language
        showNotification(`Output language changed to ${languageSelect.options[languageSelect.selectedIndex].text}`);
    });

    // Record Button Click
    recordBtn.addEventListener('click', () => {
        if (!isRecording) {
            // Start recording
            try {
                recognition.start();
                finalTranscript = ''; // Clear the final transcript for a new recording session
                lastInterimTranslation = ''; // Reset interim translation
                recordBtn.classList.add('recording');
                recordBtn.innerHTML = '<span class="mic-icon">🎙️</span> Stop Recording';
                recordingIndicator.classList.add('active');
                isRecording = true;
                showNotification('Recording started');
            } catch (error) {
                console.error('Error starting recognition:', error);
                showNotification('Failed to start recording. Please try again.', 'error');
            }
        } else {
            // Stop recording
            try {
                recognition.stop();
                recordBtn.classList.remove('recording');
                recordBtn.innerHTML = '<span class="mic-icon">🎙️</span> Start Recording';
                recordingIndicator.classList.remove('active');
                isRecording = false;
                showNotification('Recording stopped');
            } catch (error) {
                console.error('Error stopping recognition:', error);
                showNotification('Failed to stop recording. Please try again.', 'error');
            }
        }
    });

    // Speech Recognition Events
    recognition.onresult = async (event) => {
        interimTranscript = '';
        
        // Process the recognition results
        for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;
            
            if (event.results[i].isFinal) {
                let processedText = transcript;
                
                // Handle translation if enabled and language is different from speech language
                if (translationToggle.checked && languageSelect.value !== recognition.lang) {
                    transcriptionText.innerHTML = `<span class="translating">Translating...</span>`;
                    
                    try {
                        // Translate the text to the selected language
                        processedText = await translateText(transcript, languageSelect.value);
                    } catch (error) {
                        console.error('Translation error:', error);
                        processedText = transcript; // Use original text if translation fails
                    }
                }
                
                finalTranscript += processedText + ' ';
                
                // Save to history when a segment is finalized
                if (processedText.trim()) {
                    const time = new Date().toLocaleTimeString();
                    const date = new Date().toLocaleDateString();
                    const newEntry = { 
                        time: `${date} ${time}`, 
                        text: processedText.trim(),
                        lang: languageSelect.value,
                        original: transcript !== processedText ? transcript : null
                    };
                    
                    transcriptionHistory.push(newEntry);
                    localStorage.setItem('transcriptionHistory', JSON.stringify(transcriptionHistory));
                    
                    // Update the current text
                    currentText = finalTranscript.trim();
                    
                    // Update UI immediately
                    loadHistory();
                    
                    // Check for emotion if relevant
                    detectEmotion(processedText.trim());
                }
            } else {
                interimTranscript += transcript;
            }
        }
        
        // Handle real-time translation for interim results
        if (interimTranscript && translationToggle.checked && languageSelect.value !== recognition.lang) {
            // Display a "translating" message while we wait for translation
            if (!lastInterimTranslation) {
                transcriptionText.innerHTML = finalTranscript + '<span class="translating">Translating...</span>';
            }
            
            // Translate the interim transcript
            translateInterimText(interimTranscript, languageSelect.value).then(translatedInterim => {
                // Update the display with translated text
                const displayText = finalTranscript + '<span class="interim">' + translatedInterim + '</span>';
                transcriptionText.innerHTML = displayText || 'Speak to see the transcription here...';
            });
        } else {
            // No translation needed, display as-is
            const displayText = finalTranscript + '<span class="interim">' + interimTranscript + '</span>';
            transcriptionText.innerHTML = displayText || 'Speak to see the transcription here...';
        }
    };
    
    // Error handling for speech recognition
    recognition.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        let errorMessage = '';
        
        if (event.error === 'no-speech') {
            errorMessage = 'No speech detected. Please try again.';
        } else if (event.error === 'audio-capture') {
            errorMessage = 'Could not access the microphone. Please check permissions.';
        } else if (event.error === 'not-allowed') {
            errorMessage = 'Microphone access denied. Please enable permissions.';
        } else if (event.error === 'network') {
            errorMessage = 'Network error occurred. Please check your connection.';
        } else if (event.error === 'aborted') {
            errorMessage = 'Recognition aborted. Please try again.';
        } else {
            errorMessage = `An error occurred: ${event.error}`;
        }
        
        transcriptionText.textContent = errorMessage;
        recordBtn.classList.remove('recording');
        recordBtn.innerHTML = '<span class="mic-icon">🎙️</span> Start Recording';
        recordingIndicator.classList.remove('active');
        isRecording = false;
        
        showNotification(errorMessage, 'error');
    };
    
    // Handle recognition end event - we don't want auto-restart
    recognition.onend = () => {
        if (isRecording) {
            // If still in recording state but recognition ended unexpectedly
            // Don't auto-restart - this makes the stop button work correctly
            recordBtn.classList.remove('recording');
            recordBtn.innerHTML = '<span class="mic-icon">🎙️</span> Start Recording';
            recordingIndicator.classList.remove('active');
            isRecording = false;
        }
    };
    
    // Play Button Click
    playBtn.addEventListener('click', () => {
        if (currentText && currentText !== 'Speak to see the transcription here...') {
            speakText(currentText);
            showNotification('Playing audio');
        } else {
            showNotification('No text to play', 'warning');
        }
    });
    
    // Copy current transcription button
    if (copyBtn) {
        copyBtn.addEventListener('click', () => {
            const textToCopy = currentText.trim();
            if (textToCopy) {
                copyToClipboard(textToCopy);
            } else {
                showNotification('No text to copy', 'warning');
            }
        });
    }
    
    // Download history
    if (downloadBtn) {
        downloadBtn.addEventListener('click', () => {
            if (transcriptionHistory.length === 0) {
                showNotification('No history to download', 'warning');
                return;
            }
            
            // Format history for download
            let content = '# Speech Assistant Transcription History\n\n';
            transcriptionHistory.forEach((entry) => {
                content += `## ${entry.time}\n\n${entry.text}\n\n`;
                if (entry.original) {
                    content += `Original: ${entry.original}\n\n`;
                }
                content += `---\n\n`;
            });
            
            // Create download link
            const blob = new Blob([content], { type: 'text/markdown' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `speech-transcription-${new Date().toISOString().slice(0, 10)}.md`;
            document.body.appendChild(a);
            a.click();
            
            // Cleanup
            setTimeout(() => {
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
            }, 100);
            
            showNotification('History downloaded successfully');
        });
    }
    
    // Clear History
    clearHistoryBtn.addEventListener('click', () => {
        if (transcriptionHistory.length === 0) {
            showNotification('History is already empty', 'info');
            return;
        }
        
        if (confirm('Are you sure you want to clear all transcription history?')) {
            transcriptionHistory = [];
            localStorage.setItem('transcriptionHistory', JSON.stringify(transcriptionHistory));
            loadHistory();
            showNotification('History cleared');
        }
    });
    
    // Theme Toggle
    themeToggle.addEventListener('click', () => {
        document.body.classList.toggle('dark-theme');
        document.body.classList.toggle('light-theme');
        
        const isDarkTheme = document.body.classList.contains('dark-theme');
        themeIcon.textContent = isDarkTheme ? '🌙' : '☀️';
        
        // Save theme preference
        localStorage.setItem('darkTheme', isDarkTheme);
        
        showNotification(`Switched to ${isDarkTheme ? 'dark' : 'light'} theme`);
    });
    
    // Apply saved theme preference
    if (localStorage.getItem('darkTheme') === 'true') {
        document.body.classList.add('dark-theme');
        document.body.classList.remove('light-theme');
        themeIcon.textContent = '🌙';
    } else {
        document.body.classList.add('light-theme');
        document.body.classList.remove('dark-theme');
        themeIcon.textContent = '☀️';
    }

    // Update slider background for range inputs
    const updateSliderBackground = (slider) => {
        const value = (slider.value - slider.min) / (slider.max - slider.min) * 100;
        slider.style.setProperty('--value', `${value}%`);
    };

    speechRate.addEventListener('input', () => {
        updateSliderBackground(speechRate);
        document.getElementById('rate-value').textContent = speechRate.value + 'x';
    });
    
    speechVolume.addEventListener('input', () => {
        updateSliderBackground(speechVolume);
        document.getElementById('volume-value').textContent = Math.round(speechVolume.value * 100) + '%';
    });
    
    // Initialize sliders
    updateSliderBackground(speechRate);
    updateSliderBackground(speechVolume);
    
    // Simulate Emotion Detection with enhanced functionality
    function detectEmotion(text) {
        // Define keywords for different emotions
        const emotionKeywords = {
            confusion: ['confused', 'don\'t understand', 'what does this mean', 'unclear', 'help me understand', 'difficult', 'not sure'],
            frustration: ['frustrated', 'annoying', 'can\'t get this', 'giving up', 'too hard'],
            interest: ['interesting', 'fascinating', 'tell me more', 'curious', 'want to learn'],
            happiness: ['happy', 'great', 'excellent', 'wonderful', 'amazing'],
            surprise: ['wow', 'unbelievable', 'incredible', 'surprising', 'unexpected']
        };
        
        // Convert text to lowercase for case-insensitive matching
        const lowerText = text.toLowerCase();
        
        // Check for each emotion type
        let detectedEmotion = 'neutral';
        let emotionStrength = 0;
        
        for (const [emotion, keywords] of Object.entries(emotionKeywords)) {
            for (const keyword of keywords) {
                if (lowerText.includes(keyword)) {
                    detectedEmotion = emotion;
                    emotionStrength = 1;
                    break;
                }
            }
            if (emotionStrength > 0) break;
        }
        
        // Update UI with detected emotion
        emotionText.textContent = `Emotion: ${detectedEmotion.charAt(0).toUpperCase() + detectedEmotion.slice(1)}`;
        
        // Visual indication for emotion
        emotionWave.className = 'emotion-wave'; // Reset classes
        if (detectedEmotion !== 'neutral') {
            emotionWave.classList.add('active', detectedEmotion);
        }
        
        // Alert for teacher if enabled and confusion/frustration detected
        if (alertToggle.checked && (detectedEmotion === 'confusion' || detectedEmotion === 'frustration')) {
            setTimeout(() => {
                alert(`Teacher Alert: Student appears to be experiencing ${detectedEmotion}.`);
            }, 500);
        }
        
        return detectedEmotion;
    }
    
    // Add keyboard shortcuts for common actions
    document.addEventListener('keydown', (e) => {
        // Ctrl+Shift+R to toggle recording
        if (e.ctrlKey && e.shiftKey && e.key === 'R') {
            e.preventDefault();
            recordBtn.click();
        }
        
        // Ctrl+Shift+P to play current text
        if (e.ctrlKey && e.shiftKey && e.key === 'P') {
            e.preventDefault();
            playBtn.click();
        }
        
        // Escape key to stop recording if active
        if (e.key === 'Escape' && isRecording) {
            e.preventDefault();
            recordBtn.click();
        }
    });
    
    // Add speech commands for hands-free operation
    function setupSpeechCommands() {
        // Create a new instance just for commands
        const commandRecognition = new SpeechRecognition();
        commandRecognition.continuous = true;
        commandRecognition.interimResults = false;
        commandRecognition.lang = 'en-US'; // Commands in English
        
        let commandsActive = false;
        const commandActivationPhrase = 'hey assistant';
        
        // Command button
        const commandBtn = document.createElement('button');
        commandBtn.id = 'command-btn';
        commandBtn.className = 'command-btn';
        commandBtn.innerHTML = '🎤 Voice Commands: Off';
        recordBtn.parentNode.insertBefore(commandBtn, recordBtn.nextSibling);
        
        // Toggle command listening
        commandBtn.addEventListener('click', () => {
            if (!commandsActive) {
                commandRecognition.start();
                commandBtn.innerHTML = '🎤 Voice Commands: On';
                commandBtn.classList.add('active');
                commandsActive = true;
                showNotification('Voice commands activated');
            } else {
                commandRecognition.stop();
                commandBtn.innerHTML = '🎤 Voice Commands: Off';
                commandBtn.classList.remove('active');
                commandsActive = false;
                showNotification('Voice commands deactivated');
            }
        });
        
        // Process commands
        commandRecognition.onresult = (event) => {
            const transcript = event.results[event.results.length - 1][0].transcript.toLowerCase();
            
            // Check for activation phrase first if not using a command button
            if (transcript.includes(commandActivationPhrase)) {
                showNotification('Listening for commands...');
                
                // Execute commands
                if (transcript.includes('start recording')) {
                    if (!isRecording) recordBtn.click();
                } 
                else if (transcript.includes('stop recording')) {
                    if (isRecording) recordBtn.click();
                }
                else if (transcript.includes('play back') || transcript.includes('play text')) {
                    playBtn.click();
                }
                else if (transcript.includes('clear history')) {
                    clearHistoryBtn.click();
                }
                else if (transcript.includes('switch theme') || transcript.includes('change theme')) {
                    themeToggle.click();
                }
                else if (transcript.includes('download history')) {
                    if (downloadBtn) downloadBtn.click();
                }
                else if (transcript.includes('toggle translation')) {
                    translationToggle.checked = !translationToggle.checked;
                    showNotification(`Translation ${translationToggle.checked ? 'enabled' : 'disabled'}`);
                }
            }
        };
        
        // Restart if it stops
        commandRecognition.onend = () => {
            if (commandsActive) {
                try {
                    commandRecognition.start();
                } catch (e) {
                    console.error('Command recognition ended and could not restart', e);
                    commandBtn.innerHTML = '🎤 Voice Commands: Off';
                    commandBtn.classList.remove('active');
                    commandsActive = false;
                }
            }
        };
    }
    
    // Setup voice commands if browser supports it
    if (window.SpeechRecognition || window.webkitSpeechRecognition) {
        setupSpeechCommands();
    }
    
    // Add auto-save feature for current session
    let autoSaveInterval;
    
    function startAutoSave() {
        // Save every 30 seconds if there's content
        autoSaveInterval = setInterval(() => {
            if (currentText && currentText.trim() !== '') {
                localStorage.setItem('currentSessionText', currentText);
                console.log('Auto-saved current session');
            }
        }, 30000);
    }
    
    // Start auto-save
    startAutoSave();
    
    // Check for saved session on load
    const savedSessionText = localStorage.getItem('currentSessionText');
    if (savedSessionText) {
        currentText = savedSessionText;
        transcriptionText.textContent = savedSessionText;
        
        // Ask if user wants to restore
        setTimeout(() => {
            if (confirm('Found a previously saved session. Would you like to restore it?')) {
                finalTranscript = savedSessionText;
                transcriptionText.textContent = savedSessionText;
            } else {
                localStorage.removeItem('currentSessionText');
            }
        }, 1000);
    }
    
    // Create a global accessibility shortcut helper
    function createAccessibilityHelper() {
        const helpBtn = document.createElement('button');
        helpBtn.id = 'accessibility-help';
        helpBtn.className = 'help-btn';
        helpBtn.innerHTML = '❓ Help';
        document.querySelector('.control-panel').appendChild(helpBtn);
        
        helpBtn.addEventListener('click', () => {
            const helpContent = `
                <h2>Speech Assistant Keyboard Shortcuts</h2>
                <ul>
                    <li><strong>Ctrl+Shift+R</strong>: Start/Stop Recording</li>
                    <li><strong>Ctrl+Shift+P</strong>: Play current text</li>
                    <li><strong>Escape</strong>: Stop recording</li>
                </ul>
                
                <h2>Voice Commands</h2>
                <p>Start with "Hey Assistant" followed by:</p>
                <ul>
                    <li>"Start recording"</li>
                    <li>"Stop recording"</li>
                    <li>"Play back" or "Play text"</li>
                    <li>"Clear history"</li>
                    <li>"Switch theme" or "Change theme"</li>
                    <li>"Download history"</li>
                    <li>"Toggle translation"</li>
                </ul>
            `;
            
            // Create modal for help content
            const modal = document.createElement('div');
            modal.className = 'help-modal';
            modal.innerHTML = `
                <div class="help-modal-content">
                    <span class="close-modal">&times;</span>
                    <div class="help-content">${helpContent}</div>
                </div>
            `;
            
            document.body.appendChild(modal);
            
            // Close modal functionality
            const closeBtn = modal.querySelector('.close-modal');
            closeBtn.addEventListener('click', () => {
                document.body.removeChild(modal);
            });
            
            // Close when clicking outside modal content
            window.addEventListener('click', (event) => {
                if (event.target === modal) {
                    document.body.removeChild(modal);
                }
            });
        });
    }
    
    // Create accessibility helper
    createAccessibilityHelper();
    
    // Add progress indicator for long operations
    const addProgressIndicator = () => {
        const progressContainer = document.createElement('div');
        progressContainer.className = 'progress-container hidden';
        progressContainer.innerHTML = `
            <div class="progress-bar">
                <div class="progress-fill"></div>
            </div>
            <div class="progress-text">Processing...</div>
        `;
        
        document.body.appendChild(progressContainer);
        
        return {
            show: (message = 'Processing...') => {
                progressContainer.classList.remove('hidden');
                progressContainer.querySelector('.progress-text').textContent = message;
            },
            update: (percent) => {
                progressContainer.querySelector('.progress-fill').style.width = `${percent}%`;
            },
            hide: () => {
                progressContainer.classList.add('hidden');
            }
        };
    };
    
    // Create progress indicator instance
    const progress = addProgressIndicator();
    
    // Check for browser compatibility on load
    checkBrowserCompatibility();
    
    function checkBrowserCompatibility() {
        const compatibilityIssues = [];
        
        // Check for Speech Recognition API
        if (!('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)) {
            compatibilityIssues.push('Speech Recognition is not supported in your browser. Try using Chrome, Edge, or Safari.');
        }
        
        // Check for Speech Synthesis API
        if (!('speechSynthesis' in window)) {
            compatibilityIssues.push('Speech Synthesis is not supported in your browser. Try using Chrome, Edge, or Safari.');
        }
        
        // Check for localStorage
        let storageAvailable = false;
        try {
            localStorage.setItem('test', 'test');
            localStorage.removeItem('test');
            storageAvailable = true;
        } catch (e) {
            compatibilityIssues.push('Local Storage is not available. History saving will not work.');
        }
        
        // Display any compatibility issues
        if (compatibilityIssues.length > 0) {
            const warningBox = document.createElement('div');
            warningBox.className = 'compatibility-warning';
            
            let warningContent = '<h3>⚠️ Compatibility Issues</h3><ul>';
            compatibilityIssues.forEach(issue => {
                warningContent += `<li>${issue}</li>`;
            });
            warningContent += '</ul>';
            
            warningBox.innerHTML = warningContent;
            document.body.insertBefore(warningBox, document.body.firstChild);
        }
    }
    
    // Add support for mobile devices
    function setupMobileSupport() {
        // Check if device is mobile
        const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
        
        if (isMobile) {
            // Add mobile-specific class to body
            document.body.classList.add('mobile-device');
            
            // Create a floating record button for mobile
            const floatingRecordBtn = document.createElement('button');
            floatingRecordBtn.className = 'floating-record-btn';
            floatingRecordBtn.innerHTML = '🎙️';
            document.body.appendChild(floatingRecordBtn);
            
            // Sync floating button with main record button
            floatingRecordBtn.addEventListener('click', () => {
                recordBtn.click();
            });
            
            // Update floating button state when record state changes
            const updateFloatingButton = () => {
                if (isRecording) {
                    floatingRecordBtn.classList.add('recording');
                } else {
                    floatingRecordBtn.classList.remove('recording');
                }
            };
            
            // Override the click event on the original record button
            const originalClick = recordBtn.onclick;
            recordBtn.onclick = null;
            recordBtn.addEventListener('click', () => {
                setTimeout(updateFloatingButton, 100);
            });
            
            // Handle orientation changes
            window.addEventListener('orientationchange', () => {
                // Adjust UI for orientation
                setTimeout(() => {
                    const isLandscape = window.orientation === 90 || window.orientation === -90;
                    document.body.classList.toggle('landscape', isLandscape);
                }, 300);
            });
        }
    }
    
    // Initialize mobile support
    setupMobileSupport();
    
    // Export as a standalone PWA if supported
    function setupPWA() {
        if ('serviceWorker' in navigator) {
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('/service-worker.js')
                    .then(registration => {
                        console.log('ServiceWorker registration successful');
                    })
                    .catch(error => {
                        console.log('ServiceWorker registration failed:', error);
                    });
            });
            
            // Add install button if the app can be installed
            let deferredPrompt;
            const installBtn = document.createElement('button');
            installBtn.id = 'install-btn';
            installBtn.className = 'install-btn hidden';
            installBtn.textContent = 'Install App';
            document.querySelector('.app-header').appendChild(installBtn);
            
            window.addEventListener('beforeinstallprompt', (e) => {
                e.preventDefault();
                deferredPrompt = e;
                installBtn.classList.remove('hidden');
            });
            
            installBtn.addEventListener('click', () => {
                installBtn.classList.add('hidden');
                deferredPrompt.prompt();
                deferredPrompt.userChoice.then((choiceResult) => {
                    if (choiceResult.outcome === 'accepted') {
                        console.log('User accepted the install prompt');
                    }
                    deferredPrompt = null;
                });
            });
        }
    }
    
    // Initialize PWA features
    setupPWA();
});