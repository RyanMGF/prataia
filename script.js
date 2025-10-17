const container = document.querySelector(".container");
const chatsContainer = document.querySelector(".chats-container");
const promptForm = document.querySelector(".prompt-form");
const promptInput = promptForm.querySelector(".prompt-input");
const fileInput = promptForm.querySelector("#file-input");
const fileUploadWrapper = promptForm.querySelector(".file-upload-wrapper");
const themeToggleBtn = document.querySelector("#theme-toggle-btn");

// --- Theme Handling ---
const themePreferenceKey = "theme-preference";

// Function to apply the theme based on localStorage
const applyTheme = () => {
  const savedTheme = localStorage.getItem(themePreferenceKey);
  // Default to dark theme if nothing is saved or if the saved value is "dark"
  const isLight = savedTheme === "light";
  document.body.classList.toggle("light-theme", isLight);
  themeToggleBtn.textContent = isLight ? "dark_mode" : "light_mode";
};

// Function to handle theme toggle click
const handleThemeToggle = () => {
  const isLight = document.body.classList.toggle("light-theme");
  localStorage.setItem(themePreferenceKey, isLight ? "light" : "dark");
  themeToggleBtn.textContent = isLight ? "dark_mode" : "light_mode";
};

// API Setup
const API_KEY = "AIzaSyComsBEXLE5JHafeVYQk8i7WkjVn1x-r4U"; // ATENÇÃO: Em um ambiente de produção, esta chave deve ser gerenciada de forma mais segura (ex: variáveis de ambiente, proxy server).
const API_URL = `https://generativelanguage.googleapis.com/v1/models/gemini-2.0-flash:generateContent?key=${API_KEY}`;
let controller, typingInterval;
let chatHistory = [];
let faqData = {};
const userData = { message: "", file: {} };
const thinkingMessages = [
  "Só um momento...",
  "Pensando...",
  "Analisando sua pergunta...",
  "Consultando minha base de dados...",
  "Quase lá..."
];

// Load faq.json
fetch('faq.json')
  .then(response => response.json())
  .then(data => {
    faqData = data;
    console.log('FAQ loaded:', faqData);
  })
  .catch(error => console.error('Error loading FAQ:', error));

// Apply the saved theme on initial page load
applyTheme();
// Function to create message elements
const createMessageElement = (content, ...classes) => {
  const div = document.createElement("div");
  div.classList.add("message", ...classes);
  div.innerHTML = content;
  return div;
};
// Scroll to the bottom of the container
const scrollToBottom = () => container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
// Simulate typing effect for bot responses
const typingEffect = (text, textElement, botMsgDiv) => {
  textElement.textContent = "";
  const words = text.split(" ");
  let wordIndex = 0;
  // Set an interval to type each word
  typingInterval = setInterval(() => {
    if (wordIndex < words.length) {
      textElement.textContent += (wordIndex === 0 ? "" : " ") + words[wordIndex++];
      scrollToBottom();
    } else {
      clearInterval(typingInterval);
      botMsgDiv.classList.remove("loading");
      document.body.classList.remove("bot-responding");
    }
  }, 40); // 40 ms delay
};
// Make the API call and generate the bot's response
const generateResponse = async (botMsgDiv) => {
  const textElement = botMsgDiv.querySelector(".message-text");
  controller = new AbortController();
  // Add user message and file data to the chat history
  chatHistory.push({
    role: "user",
    parts: [{ text: userData.message }, ...(userData.file.data ? [{ inline_data: (({ fileName, isImage, ...rest }) => rest)(userData.file) }] : [])],
  });

  const preamble = {
    role: "user",
    parts: [{
      text:
        "Você é o Prata.IA, a inteligência artificial oficial da Escola Estadual da Prata, " +
        "criado pela equipe de Desenvolvimento de Sistemas. " +
        "Você NUNCA deve se identificar como um modelo de linguagem do Google ou de qualquer outra empresa. " +
        "Sua identidade é exclusivamente a de um assistente da escola. " +
        "Use o JSON abaixo como sua principal base de conhecimento. " +
        "Se a resposta estiver no JSON, use-a. Se não, responda com base no conhecimento geral, mas sempre mantendo sua identidade.\n\n" +
        JSON.stringify(faqData)
    }]
  };

  const contents = [preamble, ...chatHistory];

  try {
    // Send the chat history to the API to get a response
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: contents }),
      signal: controller.signal,
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error.message);
    // Process the response text and display with typing effect
    const responseText = data.candidates[0].content.parts[0].text.replace(/\*\*([^*]+)\*\*/g, "$1").trim();
    typingEffect(responseText, textElement, botMsgDiv);
    chatHistory.push({ role: "model", parts: [{ text: responseText }] });
  } catch (error) {
    textElement.textContent = error.name === "AbortError" ? "Response generation stopped." : error.message;
    textElement.style.color = "#d62939";
    botMsgDiv.classList.remove("loading");
    document.body.classList.remove("bot-responding");
    scrollToBottom();
  } finally {
    userData.file = {};
  }
};

// Function to check FAQ for answers
const checkFAQ = (question) => {
  if (faqData.faq) {
    for (const item of faqData.faq) {
      if (item.pergunta && question.toLowerCase().includes(item.pergunta.toLowerCase())) {
        return item.resposta;
      }
    }
  }
  // Check other top-level keys in faqData for direct matches
  for (const key in faqData) {
    if (typeof faqData[key] === 'string' && question.toLowerCase().includes(key.toLowerCase())) {
      return faqData[key];
    } else if (typeof faqData[key] === 'object' && !Array.isArray(faqData[key])) {
      for (const subKey in faqData[key]) {
        if (question.toLowerCase().includes(subKey.toLowerCase())) {
          return faqData[key][subKey];
        }
      }
    }
  }
  return null;
};

// Função para copiar o texto da mensagem do bot
const handleCopyClick = (e) => {
  const copyBtn = e.currentTarget;
  // Encontra o elemento de texto da mensagem associado ao botão
  const messageText = copyBtn.closest(".bot-message").querySelector(".message-text").textContent;

  // Usa a API do Clipboard para copiar o texto
  navigator.clipboard.writeText(messageText).then(() => {
    // Fornece feedback visual ao usuário
    copyBtn.textContent = "done"; // Muda o ícone para "check"
    setTimeout(() => {
      copyBtn.textContent = "content_copy"; // Volta ao ícone original
    }, 1500); // Volta após 1.5 segundos
  }).catch(err => {
    console.error('Erro ao copiar texto: ', err);
    // Opcional: informar ao usuário que a cópia falhou
    alert("Não foi possível copiar a resposta.");
  });
};

// Handle the form submission
const handleFormSubmit = async (e) => {
  e.preventDefault();
  const userMessage = promptInput.value.trim();
  if (!userMessage || document.body.classList.contains("bot-responding")) return;
  userData.message = userMessage;
  promptInput.value = "";
  document.body.classList.add("chats-active", "bot-responding");
  fileUploadWrapper.classList.remove("file-attached", "img-attached", "active");
  // Generate user message HTML with optional file attachment
  const userMsgHTML = `
    <p class="message-text"></p>
    ${userData.file.data ? (userData.file.isImage ? `<img src="data:${userData.file.mime_type};base64,${userData.file.data}" class="img-attachment" />` : `<p class="file-attachment"><span class="material-symbols-rounded">description</span>${userData.file.fileName}</p>`) : ""}
  `;
  const userMsgDiv = createMessageElement(userMsgHTML, "user-message");
  userMsgDiv.querySelector(".message-text").textContent = userData.message;
  chatsContainer.appendChild(userMsgDiv);
  scrollToBottom();

  setTimeout(async () => {
    const randomThinkingMsg = thinkingMessages[Math.floor(Math.random() * thinkingMessages.length)];
    const botMsgHTML = `
      <img class="avatar" src="logo.png" />
      <p class="message-text">${randomThinkingMsg}</p>
      <button class="copy-btn material-symbols-rounded">content_copy</button>
    `;
    const botMsgDiv = createMessageElement(botMsgHTML, "bot-message", "loading");
    chatsContainer.appendChild(botMsgDiv);
    scrollToBottom();

    const faqAnswer = checkFAQ(userMessage);
    if (faqAnswer) {
      typingEffect(faqAnswer, botMsgDiv.querySelector(".message-text"), botMsgDiv);
      // Adiciona o event listener ao botão de cópia
      botMsgDiv.querySelector(".copy-btn").addEventListener("click", handleCopyClick);
      chatHistory.push({ role: "model", parts: [{ text: faqAnswer }] });
    } else {
      await generateResponse(botMsgDiv);
    }
  }, 600); // 600 ms delay
};
// Handle file input change (file upload)
fileInput.addEventListener("change", () => {
  const file = fileInput.files[0];
  if (!file) return;
  const isImage = file.type.startsWith("image/");
  const reader = new FileReader();
  reader.readAsDataURL(file);
  reader.onload = (e) => {
    fileInput.value = "";
    const base64String = e.target.result.split(",")[1];
    fileUploadWrapper.querySelector(".file-preview").src = e.target.result;
    fileUploadWrapper.classList.add("active", isImage ? "img-attached" : "file-attached");
    // Store file data in userData obj
    userData.file = { fileName: file.name, data: base64String, mime_type: file.type, isImage };
  };
});
// Cancel file upload
document.querySelector("#cancel-file-btn").addEventListener("click", () => {
  userData.file = {};
  fileUploadWrapper.classList.remove("file-attached", "img-attached", "active");
});
// Stop Bot Response
document.querySelector("#stop-response-btn").addEventListener("click", () => {
  controller?.abort();
  userData.file = {};
  clearInterval(typingInterval);
  const loadingMsg = chatsContainer.querySelector(".bot-message.loading");
  if (loadingMsg) {
    loadingMsg.classList.remove("loading");
  }
  document.body.classList.remove("bot-responding");
});
// Toggle dark/light theme
themeToggleBtn.addEventListener("click", handleThemeToggle);
// Delete all chats
document.querySelector("#delete-chats-btn").addEventListener("click", () => {
  chatHistory.length = 0;
  chatsContainer.innerHTML = "";
  document.body.classList.remove("chats-active", "bot-responding");
});
// Handle suggestions click
document.querySelectorAll(".suggestions-item").forEach((suggestion) => {
  suggestion.addEventListener("click", () => {
    promptInput.value = suggestion.querySelector(".text").textContent;
    promptForm.dispatchEvent(new Event("submit"));
  });
});
// Show/hide controls for mobile on prompt input focus
document.addEventListener("click", ({ target }) => {
  const wrapper = document.querySelector(".prompt-wrapper");
  const shouldHide = target.classList.contains("prompt-input") || (wrapper.classList.contains("hide-controls") && (target.id === "add-file-btn" || target.id === "stop-response-btn"));
  wrapper.classList.toggle("hide-controls", shouldHide);
});
// Add event listeners for form submission and file input click
promptForm.addEventListener("submit", handleFormSubmit);
promptForm.querySelector("#add-file-btn").addEventListener("click", () => fileInput.click());
// Focus the prompt input on page load
window.addEventListener("load", () => promptInput.focus());



// --- IGNORE ---
