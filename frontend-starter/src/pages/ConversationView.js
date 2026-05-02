// src/pages/ConversationView.js
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Avatar,
  Badge,
  Box,
  Button,
  Divider,
  Flex,
  FormControl,
  FormLabel,
  HStack,
  IconButton,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  SimpleGrid,
  Spinner,
  Text,
  Textarea,
  Tooltip,
  useColorModeValue,
  useDisclosure,
  useToast,
  VStack,
} from "@chakra-ui/react";
import { FiMic, FiSend, FiFileText } from "react-icons/fi";
import { useNavigate, useParams } from "react-router-dom";
import {
  addMessage,
  getConversation,
  getConversations,
  getTemplates,
  interveneInConversation,
} from "../api";
import { useWebSocket } from "../context/WebSocketContext";
import { timeAgo } from "../utils/dateUtils";

const statusColorMap = {
  active: "green",
  waiting: "yellow",
  escalated: "red",
  resolved: "gray",
};

const ConversationView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { lastMessage } = useWebSocket();
  const { isOpen, onOpen, onClose } = useDisclosure();

  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.700");
  const mutedText = useColorModeValue("gray.500", "gray.400");

  const [conversation, setConversation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [conversationList, setConversationList] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [messageInput, setMessageInput] = useState("");
  const [sending, setSending] = useState(false);
  const [isSupervisorMode, setIsSupervisorMode] = useState(false);

  const [templates, setTemplates] = useState([]);
  const [templatesLoading, setTemplatesLoading] = useState(false);
  const [templatesError, setTemplatesError] = useState(null);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [templateVariables, setTemplateVariables] = useState([]);
  const [templateValues, setTemplateValues] = useState({});

  const [speechSupported, setSpeechSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);

  const extractVariables = (content = "") => {
    const matches = [...content.matchAll(/{{\s*([a-zA-Z0-9_]+)\s*}}/g)];
    const unique = new Set(matches.map((match) => match[1]));
    return Array.from(unique);
  };

  const appendMessage = (newMessage) => {
    setConversation((prev) => {
      if (!prev) return prev;
      const existing = prev.messages?.some(
        (msg) =>
          msg.text === newMessage.text &&
          msg.sender === newMessage.sender &&
          String(msg.timestamp) === String(newMessage.timestamp),
      );
      if (existing) return prev;
      return {
        ...prev,
        messages: [...(prev.messages || []), newMessage],
      };
    });
  };

  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    setSpeechSupported(Boolean(SpeechRecognition));

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  useEffect(() => {
    const loadConversation = async () => {
      try {
        setLoading(true);
        const data = await getConversation(id);
        setConversation(data);
        setError(null);
      } catch (err) {
        setError(err?.message || "Failed to load conversation");
      } finally {
        setLoading(false);
      }
    };

    loadConversation();
  }, [id]);

  useEffect(() => {
    if (conversation?.humanIntervention?.occurred) {
      setIsSupervisorMode(true);
    }
  }, [conversation]);

  useEffect(() => {
    const loadList = async () => {
      try {
        setListLoading(true);
        const data = await getConversations();
        setConversationList(data.data || []);
      } catch (err) {
        setConversationList([]);
      } finally {
        setListLoading(false);
      }
    };

    loadList();
  }, []);

  useEffect(() => {
    if (!lastMessage || !conversation) return;

    if (
      (lastMessage.type === "message_update" ||
        lastMessage.type === "new_message") &&
      lastMessage.conversationId === conversation.id
    ) {
      appendMessage(lastMessage.message);
    }

    if (
      lastMessage.type === "status_update" &&
      lastMessage.conversationId === conversation.id
    ) {
      setConversation((prev) =>
        prev ? { ...prev, status: lastMessage.status } : prev,
      );
    }
  }, [lastMessage, conversation]);

  useEffect(() => {
    if (!isOpen) return;

    const loadTemplates = async () => {
      try {
        setTemplatesLoading(true);
        const data = await getTemplates();
        setTemplates(data || []);
        setTemplatesError(null);
      } catch (err) {
        setTemplatesError(err?.message || "Failed to load templates");
      } finally {
        setTemplatesLoading(false);
      }
    };

    loadTemplates();
  }, [isOpen]);

  useEffect(() => {
    if (!selectedTemplate) {
      setTemplateVariables([]);
      setTemplateValues({});
      return;
    }

    const variables = extractVariables(selectedTemplate.content);
    setTemplateVariables(variables);
    const initialValues = variables.reduce((acc, variable) => {
      acc[variable] = "";
      return acc;
    }, {});
    setTemplateValues(initialValues);
  }, [selectedTemplate]);

  const handleTemplateClose = () => {
    setSelectedTemplate(null);
    setTemplateVariables([]);
    setTemplateValues({});
    onClose();
  };

  const handleTemplateInsert = () => {
    if (!selectedTemplate) return;

    const parsed = selectedTemplate.content.replace(
      /{{\s*([a-zA-Z0-9_]+)\s*}}/g,
      (_match, key) => templateValues[key] || "",
    );

    setMessageInput((prev) => (prev ? `${prev} ${parsed}` : parsed));
    handleTemplateClose();
  };

  const handleSend = async () => {
    if (!conversation || !messageInput.trim()) return;

    try {
      setSending(true);
      const message = await addMessage(conversation.id, {
        sender: "supervisor",
        text: messageInput.trim(),
      });
      appendMessage(message);
      setMessageInput("");
    } catch (err) {
      toast({
        title: "Failed to send message",
        description: err?.message || "Please try again.",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setSending(false);
    }
  };

  const handleTakeOver = async () => {
    if (!conversation) return;

    try {
      await interveneInConversation(conversation.id, "supervisor-001", "");
      setIsSupervisorMode(true);
      toast({
        title: "Supervisor mode enabled",
        status: "success",
        duration: 2000,
        isClosable: true,
      });
    } catch (err) {
      toast({
        title: "Failed to take over",
        description: err?.message || "Please try again.",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const handleMicClick = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      toast({
        title: "Voice input unavailable",
        description: "Your browser does not support speech recognition.",
        status: "info",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setMessageInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };

    recognition.onerror = () => {
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  const conversationMeta = useMemo(() => {
    if (!conversation) return null;
    const sentiment = conversation.metrics?.sentiment;
    return {
      sentiment: typeof sentiment === "number" ? sentiment : null,
      responseTime: conversation.metrics?.responseTime ?? null,
      confidenceScore: conversation.metrics?.confidenceScore ?? null,
    };
  }, [conversation]);

  if (loading) {
    return (
      <Flex justify="center" py={12}>
        <Spinner />
      </Flex>
    );
  }

  if (error || !conversation) {
    return (
      <Box p={4} color="red.500">
        {error || "Conversation not found."}
      </Box>
    );
  }

  return (
    <Flex direction={{ base: "column", xl: "row" }} gap={6}>
      <Box
        bg={cardBg}
        borderRadius="xl"
        border="1px solid"
        borderColor={borderColor}
        p={4}
        w={{ base: "100%", xl: "280px" }}
      >
        <Text fontWeight="semibold" mb={4}>
          Customer Conversations
        </Text>
        {listLoading ? (
          <Flex justify="center" py={6}>
            <Spinner />
          </Flex>
        ) : (
          <VStack align="stretch" spacing={3}>
            {conversationList.map((item) => (
              <Flex
                key={item.id}
                align="center"
                gap={3}
                p={3}
                borderRadius="lg"
                border="1px solid"
                borderColor={
                  item.id === conversation.id ? "purple.400" : borderColor
                }
                bg={item.id === conversation.id ? "purple.50" : "transparent"}
                cursor="pointer"
                onClick={() => navigate(`/conversation/${item.id}`)}
              >
                <Avatar name={item.customer?.name} size="sm" />
                <Box flex="1">
                  <Text fontWeight="semibold" fontSize="sm">
                    {item.customer?.name || "Unknown"}
                  </Text>
                  <Text fontSize="xs" color={mutedText}>
                    {item.startTime ? timeAgo(new Date(item.startTime)) : ""}
                  </Text>
                </Box>
                <Badge colorScheme={statusColorMap[item.status] || "gray"}>
                  {item.status}
                </Badge>
              </Flex>
            ))}
          </VStack>
        )}
      </Box>

      <Box
        flex="1"
        bg={cardBg}
        borderRadius="xl"
        border="1px solid"
        borderColor={borderColor}
        p={{ base: 4, md: 6 }}
        display="flex"
        flexDirection="column"
        minH={{ base: "auto", xl: "640px" }}
      >
        <Flex justify="space-between" align="center" mb={4}>
          <Box>
            <Text fontWeight="semibold" fontSize="lg">
              {conversation.customer?.name || "Customer"}
            </Text>
            <HStack spacing={2} mt={1}>
              <Badge
                colorScheme={statusColorMap[conversation.status] || "gray"}
              >
                {conversation.status}
              </Badge>
              {conversation.alertLevel && (
                <Badge
                  colorScheme={
                    conversation.alertLevel === "high" ? "red" : "yellow"
                  }
                >
                  {conversation.alertLevel}
                </Badge>
              )}
            </HStack>
          </Box>
          <Button
            size="sm"
            colorScheme="purple"
            variant={isSupervisorMode ? "solid" : "outline"}
            onClick={handleTakeOver}
          >
            {isSupervisorMode ? "Supervisor Mode" : "Take Over"}
          </Button>
        </Flex>

        <VStack align="stretch" spacing={4} flex="1" overflowY="auto" pr={1}>
          {(conversation.messages || []).map((msg, index) => (
            <Flex
              key={`${msg.timestamp || index}-${msg.sender}`}
              justify={msg.sender === "agent" ? "flex-end" : "flex-start"}
            >
              <Box
                bg={msg.sender === "agent" ? "blue.50" : "gray.50"}
                border="1px solid"
                borderColor={borderColor}
                borderRadius="lg"
                p={3}
                maxW="80%"
              >
                <Text
                  fontSize="xs"
                  color={mutedText}
                  textTransform="capitalize"
                >
                  {msg.sender}
                </Text>
                <Text>{msg.text}</Text>
              </Box>
            </Flex>
          ))}
        </VStack>

        <Divider my={4} />
        <Box>
          <Textarea
            value={messageInput}
            onChange={(event) => setMessageInput(event.target.value)}
            placeholder="Type your response..."
            resize="none"
            minH="90px"
          />
          <Flex justify="space-between" align="center" mt={3}>
            <HStack spacing={2}>
              {isSupervisorMode && (
                <Button
                  size="sm"
                  leftIcon={<FiFileText />}
                  variant="outline"
                  onClick={onOpen}
                >
                  Use Template
                </Button>
              )}
              <Tooltip
                label={
                  speechSupported
                    ? isListening
                      ? "Listening..."
                      : "Voice input"
                    : "Voice input is not supported"
                }
              >
                <IconButton
                  aria-label="Voice input"
                  icon={<FiMic />}
                  size="sm"
                  variant="outline"
                  isDisabled={!speechSupported}
                  onClick={handleMicClick}
                />
              </Tooltip>
            </HStack>
            <Button
              size="sm"
              colorScheme="purple"
              rightIcon={<FiSend />}
              onClick={handleSend}
              isLoading={sending}
            >
              Send
            </Button>
          </Flex>
        </Box>
      </Box>

      <Box
        bg={cardBg}
        borderRadius="xl"
        border="1px solid"
        borderColor={borderColor}
        p={4}
        w={{ base: "100%", xl: "300px" }}
      >
        <Text fontWeight="semibold" mb={4}>
          Customer Details
        </Text>
        <HStack spacing={3} mb={4}>
          <Avatar name={conversation.customer?.name} size="md" />
          <Box>
            <Text fontWeight="medium">{conversation.customer?.name}</Text>
            <Text fontSize="sm" color={mutedText}>
              {conversation.customer?.id}
            </Text>
          </Box>
        </HStack>

        <Divider my={3} />
        <Text fontWeight="semibold" mb={2}>
          Conversation Metrics
        </Text>
        <VStack align="stretch" spacing={2} fontSize="sm">
          <Flex justify="space-between">
            <Text color={mutedText}>Response Time</Text>
            <Text>
              {conversationMeta?.responseTime
                ? `${conversationMeta.responseTime.toFixed(1)} sec`
                : "-"}
            </Text>
          </Flex>
          <Flex justify="space-between">
            <Text color={mutedText}>Sentiment</Text>
            <Text>
              {conversationMeta?.sentiment !== null
                ? `${Math.round(conversationMeta.sentiment * 100)}%`
                : "-"}
            </Text>
          </Flex>
          <Flex justify="space-between">
            <Text color={mutedText}>Confidence</Text>
            <Text>
              {conversationMeta?.confidenceScore
                ? `${Math.round(conversationMeta.confidenceScore * 100)}%`
                : "-"}
            </Text>
          </Flex>
        </VStack>
      </Box>

      <Modal isOpen={isOpen} onClose={handleTemplateClose} size="4xl">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>Select a Response Template</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            {templatesError && (
              <Box mb={4} color="red.500">
                {templatesError}
              </Box>
            )}
            <SimpleGrid columns={{ base: 1, lg: 3 }} spacing={6}>
              <Box
                border="1px solid"
                borderColor={borderColor}
                borderRadius="lg"
                p={4}
                maxH="360px"
                overflowY="auto"
              >
                {templatesLoading ? (
                  <Flex justify="center" py={6}>
                    <Spinner />
                  </Flex>
                ) : (
                  <VStack align="stretch" spacing={3}>
                    {templates.map((template) => (
                      <Box
                        key={template.id}
                        border="1px solid"
                        borderColor={
                          selectedTemplate?.id === template.id
                            ? "purple.400"
                            : borderColor
                        }
                        borderRadius="md"
                        p={3}
                        cursor="pointer"
                        onClick={() => setSelectedTemplate(template)}
                      >
                        <Text fontWeight="semibold">{template.name}</Text>
                        <Text fontSize="xs" color={mutedText}>
                          {template.category}
                        </Text>
                      </Box>
                    ))}
                  </VStack>
                )}
              </Box>
              <Box
                gridColumn={{ base: "auto", lg: "span 2" }}
                border="1px solid"
                borderColor={borderColor}
                borderRadius="lg"
                p={4}
              >
                <Text fontWeight="semibold" mb={3}>
                  Preview
                </Text>
                {selectedTemplate ? (
                  <VStack align="stretch" spacing={4}>
                    <Box
                      p={3}
                      borderRadius="md"
                      bg="gray.50"
                      border="1px solid"
                      borderColor={borderColor}
                    >
                      <Text fontSize="sm">{selectedTemplate.content}</Text>
                    </Box>
                    {templateVariables.length > 0 && (
                      <Box>
                        <Text fontWeight="semibold" mb={2}>
                          Fill Variables
                        </Text>
                        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
                          {templateVariables.map((variable) => (
                            <FormControl key={variable}>
                              <FormLabel fontSize="sm">{variable}</FormLabel>
                              <Input
                                size="sm"
                                value={templateValues[variable] || ""}
                                onChange={(event) =>
                                  setTemplateValues((prev) => ({
                                    ...prev,
                                    [variable]: event.target.value,
                                  }))
                                }
                              />
                            </FormControl>
                          ))}
                        </SimpleGrid>
                      </Box>
                    )}
                  </VStack>
                ) : (
                  <Text color={mutedText}>
                    Select a template to preview its content.
                  </Text>
                )}
              </Box>
            </SimpleGrid>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={handleTemplateClose}>
              Cancel
            </Button>
            <Button
              colorScheme="purple"
              onClick={handleTemplateInsert}
              isDisabled={!selectedTemplate}
            >
              Insert
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Flex>
  );
};

export default ConversationView;
