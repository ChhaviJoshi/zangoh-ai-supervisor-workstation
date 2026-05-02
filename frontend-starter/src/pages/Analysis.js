import React, { useEffect, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Flex,
  FormControl,
  FormLabel,
  Heading,
  HStack,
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
  Switch,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  Text,
  Textarea,
  useColorModeValue,
  useDisclosure,
  useToast,
} from "@chakra-ui/react";
import { FiTrash2 } from "react-icons/fi";
import { createTemplate, deleteTemplate, getTemplates } from "../api";

const Analysis = () => {
  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.700");
  const mutedText = useColorModeValue("gray.500", "gray.400");
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();

  const [tabIndex, setTabIndex] = useState(0);
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const [formState, setFormState] = useState({
    name: "",
    category: "",
    content: "",
    isShared: false,
  });

  const loadTemplates = async (sharedOnly) => {
    try {
      setLoading(true);
      const data = await getTemplates(
        typeof sharedOnly === "boolean" ? { shared: sharedOnly } : {},
      );
      setTemplates(data || []);
      setError(null);
    } catch (err) {
      setError(err?.message || "Failed to load templates");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTemplates(tabIndex === 1);
  }, [tabIndex]);

  const handleCreate = async () => {
    if (!formState.name || !formState.category || !formState.content) {
      toast({
        title: "Missing fields",
        description: "Name, category, and content are required.",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    try {
      setIsSaving(true);
      const created = await createTemplate({
        name: formState.name,
        category: formState.category,
        content: formState.content,
        isShared: formState.isShared,
      });

      if (!formState.isShared && tabIndex === 1) {
        onClose();
        setFormState({ name: "", category: "", content: "", isShared: false });
        return;
      }

      setTemplates((prev) => [created, ...prev]);
      toast({
        title: "Template created",
        status: "success",
        duration: 2500,
        isClosable: true,
      });
      onClose();
      setFormState({ name: "", category: "", content: "", isShared: false });
    } catch (err) {
      toast({
        title: "Failed to create template",
        description: err?.message || "Please try again.",
        status: "error",
        duration: 3500,
        isClosable: true,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (templateId) => {
    try {
      await deleteTemplate(templateId);
      setTemplates((prev) => prev.filter((tpl) => tpl.id !== templateId));
      toast({
        title: "Template deleted",
        status: "info",
        duration: 2000,
        isClosable: true,
      });
    } catch (err) {
      toast({
        title: "Failed to delete template",
        description: err?.message || "Please try again.",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  return (
    <Box p={{ base: 4, md: 8 }} maxW="1200px" mx="auto">
      <Flex justify="space-between" align="center" mb={6}>
        <Heading fontSize="2xl">Response Templates</Heading>
        <Button colorScheme="purple" onClick={onOpen}>
          Create Template
        </Button>
      </Flex>

      <Tabs
        index={tabIndex}
        onChange={setTabIndex}
        colorScheme="purple"
        variant="enclosed"
      >
        <TabList mb={4}>
          <Tab fontWeight="semibold">My Templates</Tab>
          <Tab fontWeight="semibold">Shared Templates</Tab>
        </TabList>

        <TabPanels>
          <TabPanel px={0}>
            {error && (
              <Box mb={4} color="red.500">
                {error}
              </Box>
            )}
            {loading ? (
              <Flex justify="center" py={8}>
                <Spinner />
              </Flex>
            ) : (
              <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={6}>
                {templates.length === 0 ? (
                  <Box
                    border="1px solid"
                    borderColor={borderColor}
                    borderRadius="xl"
                    p={6}
                  >
                    <Text color={mutedText}>
                      No templates yet. Create your first template.
                    </Text>
                  </Box>
                ) : (
                  templates.map((template) => (
                    <Box
                      key={template.id}
                      border="1px solid"
                      borderColor={borderColor}
                      borderRadius="xl"
                      p={5}
                      bg={cardBg}
                    >
                      <Flex justify="space-between" align="flex-start" mb={3}>
                        <Box>
                          <Text fontWeight="semibold">{template.name}</Text>
                          <Text fontSize="sm" color={mutedText}>
                            {template.category}
                          </Text>
                        </Box>
                        <Button
                          size="sm"
                          variant="ghost"
                          colorScheme="red"
                          onClick={() => handleDelete(template.id)}
                        >
                          <FiTrash2 />
                        </Button>
                      </Flex>
                      <Text fontSize="sm" color={mutedText} noOfLines={3}>
                        {template.content}
                      </Text>
                      <HStack spacing={2} mt={4}>
                        <Badge colorScheme="purple">{template.category}</Badge>
                        {template.isShared && (
                          <Badge colorScheme="green">Shared</Badge>
                        )}
                      </HStack>
                    </Box>
                  ))
                )}
              </SimpleGrid>
            )}
          </TabPanel>
          <TabPanel px={0}>
            <Box>
              {error && (
                <Box mb={4} color="red.500">
                  {error}
                </Box>
              )}
              {loading ? (
                <Flex justify="center" py={8}>
                  <Spinner />
                </Flex>
              ) : (
                <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={6}>
                  {templates.length === 0 ? (
                    <Box
                      border="1px solid"
                      borderColor={borderColor}
                      borderRadius="xl"
                      p={6}
                    >
                      <Text color={mutedText}>
                        No shared templates available.
                      </Text>
                    </Box>
                  ) : (
                    templates.map((template) => (
                      <Box
                        key={template.id}
                        border="1px solid"
                        borderColor={borderColor}
                        borderRadius="xl"
                        p={5}
                        bg={cardBg}
                      >
                        <Text fontWeight="semibold">{template.name}</Text>
                        <Text fontSize="sm" color={mutedText}>
                          {template.category}
                        </Text>
                        <Text
                          fontSize="sm"
                          color={mutedText}
                          mt={3}
                          noOfLines={3}
                        >
                          {template.content}
                        </Text>
                        <HStack spacing={2} mt={4}>
                          <Badge colorScheme="green">Shared</Badge>
                          <Badge colorScheme="purple">
                            {template.category}
                          </Badge>
                        </HStack>
                      </Box>
                    ))
                  )}
                </SimpleGrid>
              )}
            </Box>
          </TabPanel>
        </TabPanels>
      </Tabs>

      <Modal isOpen={isOpen} onClose={onClose} size="xl">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>Create Template</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <Flex direction="column" gap={4}>
              <FormControl>
                <FormLabel>Name</FormLabel>
                <Input
                  value={formState.name}
                  onChange={(event) =>
                    setFormState((prev) => ({
                      ...prev,
                      name: event.target.value,
                    }))
                  }
                  placeholder="Template name"
                />
              </FormControl>
              <FormControl>
                <FormLabel>Category</FormLabel>
                <Input
                  value={formState.category}
                  onChange={(event) =>
                    setFormState((prev) => ({
                      ...prev,
                      category: event.target.value,
                    }))
                  }
                  placeholder="Chat, Returns, Shipping"
                />
              </FormControl>
              <FormControl>
                <FormLabel>Content</FormLabel>
                <Textarea
                  value={formState.content}
                  onChange={(event) =>
                    setFormState((prev) => ({
                      ...prev,
                      content: event.target.value,
                    }))
                  }
                  placeholder="Hi {{customer_name}}, how can I help today?"
                  minH="140px"
                />
                <Text fontSize="xs" color={mutedText} mt={2}>
                  Use double braces for variables, e.g. {{ customer_name }}.
                </Text>
              </FormControl>
              <FormControl display="flex" alignItems="center" gap={3}>
                <Switch
                  colorScheme="purple"
                  isChecked={formState.isShared}
                  onChange={(event) =>
                    setFormState((prev) => ({
                      ...prev,
                      isShared: event.target.checked,
                    }))
                  }
                />
                <FormLabel mb={0}>Share with team</FormLabel>
              </FormControl>
            </Flex>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={onClose}>
              Cancel
            </Button>
            <Button
              colorScheme="purple"
              onClick={handleCreate}
              isLoading={isSaving}
            >
              Save Template
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default Analysis;
