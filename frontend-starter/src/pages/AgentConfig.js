import React, { useEffect, useMemo, useState } from "react";
import {
  Box,
  Button,
  Flex,
  FormControl,
  FormLabel,
  Heading,
  HStack,
  NumberInput,
  NumberInputField,
  SimpleGrid,
  Slider,
  SliderFilledTrack,
  SliderThumb,
  SliderTrack,
  Spinner,
  Switch,
  Text,
  useColorModeValue,
  useToast,
  VStack,
} from "@chakra-ui/react";
import { getAgents, updateAgent } from "../api";

const AgentConfig = () => {
  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.700");
  const mutedText = useColorModeValue("gray.500", "gray.400");
  const toast = useToast();

  const [agents, setAgents] = useState([]);
  const [loadingAgents, setLoadingAgents] = useState(true);
  const [selectedAgentId, setSelectedAgentId] = useState(null);
  const [saving, setSaving] = useState(false);

  const [temperature, setTemperature] = useState(0.7);
  const [topP, setTopP] = useState(1);
  const [maxTokens, setMaxTokens] = useState(150);
  const [capabilities, setCapabilities] = useState([]);

  useEffect(() => {
    const loadAgents = async () => {
      try {
        setLoadingAgents(true);
        const data = await getAgents();
        setAgents(data || []);
        if (data?.length) {
          setSelectedAgentId(data[0].id);
        }
      } catch (error) {
        toast({
          title: "Failed to load agents",
          description: error?.message || "Please try again.",
          status: "error",
          duration: 4000,
          isClosable: true,
        });
      } finally {
        setLoadingAgents(false);
      }
    };

    loadAgents();
  }, [toast]);

  const selectedAgent = useMemo(
    () => agents.find((agent) => agent.id === selectedAgentId),
    [agents, selectedAgentId],
  );

  useEffect(() => {
    if (!selectedAgent) return;
    setTemperature(selectedAgent.parameters?.temperature ?? 0.7);
    setTopP(selectedAgent.parameters?.top_p ?? 1);
    setMaxTokens(selectedAgent.parameters?.max_tokens ?? 150);
    setCapabilities(selectedAgent.capabilities || []);
  }, [selectedAgent]);

  const handleCapabilityToggle = (capabilityId) => {
    setCapabilities((prev) =>
      prev.map((capability) =>
        capability.id === capabilityId
          ? { ...capability, enabled: !capability.enabled }
          : capability,
      ),
    );
  };

  const handleSave = async () => {
    if (!selectedAgent) return;

    try {
      setSaving(true);
      await updateAgent(selectedAgent.id, {
        parameters: {
          temperature,
          top_p: topP,
          max_tokens: maxTokens,
        },
        capabilities: capabilities.map(({ id, enabled }) => ({ id, enabled })),
      });

      toast({
        title: "Configuration saved",
        description: "Agent settings were updated successfully.",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    } catch (error) {
      toast({
        title: "Save failed",
        description: error?.message || "Please try again.",
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box>
      <Flex justify="space-between" align="center" mb={6}>
        <Heading size="lg">Configure your AI Agent</Heading>
        <Button colorScheme="purple" onClick={handleSave} isLoading={saving}>
          Save Configuration
        </Button>
      </Flex>

      <Flex gap={6} align="stretch" direction={{ base: "column", lg: "row" }}>
        <Box
          bg={cardBg}
          borderRadius="xl"
          border="1px solid"
          borderColor={borderColor}
          p={4}
          w={{ base: "100%", lg: "280px" }}
        >
          <Text fontWeight="semibold" mb={4}>
            Agents
          </Text>
          {loadingAgents ? (
            <Flex justify="center" py={6}>
              <Spinner />
            </Flex>
          ) : (
            <VStack align="stretch" spacing={2}>
              {agents.map((agent) => (
                <Button
                  key={agent.id}
                  variant={agent.id === selectedAgentId ? "solid" : "ghost"}
                  justifyContent="flex-start"
                  onClick={() => setSelectedAgentId(agent.id)}
                >
                  <Flex direction="column" align="flex-start">
                    <Text fontWeight="semibold">{agent.name}</Text>
                    <Text fontSize="xs" color={mutedText}>
                      {agent.model}
                    </Text>
                  </Flex>
                </Button>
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
        >
          {selectedAgent ? (
            <VStack align="stretch" spacing={6}>
              <Box>
                <Text fontWeight="semibold" mb={1}>
                  {selectedAgent.name}
                </Text>
                <Text fontSize="sm" color={mutedText}>
                  {selectedAgent.description ||
                    "Configure the selected agent parameters."}
                </Text>
              </Box>

              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
                <FormControl>
                  <FormLabel>Temperature</FormLabel>
                  <Slider
                    value={temperature}
                    min={0}
                    max={1}
                    step={0.01}
                    onChange={setTemperature}
                  >
                    <SliderTrack>
                      <SliderFilledTrack bg="purple.500" />
                    </SliderTrack>
                    <SliderThumb />
                  </Slider>
                  <Text fontSize="sm" color={mutedText} mt={2}>
                    {temperature.toFixed(2)}
                  </Text>
                </FormControl>

                <FormControl>
                  <FormLabel>Top P</FormLabel>
                  <Slider
                    value={topP}
                    min={0}
                    max={1}
                    step={0.01}
                    onChange={setTopP}
                  >
                    <SliderTrack>
                      <SliderFilledTrack bg="purple.500" />
                    </SliderTrack>
                    <SliderThumb />
                  </Slider>
                  <Text fontSize="sm" color={mutedText} mt={2}>
                    {topP.toFixed(2)}
                  </Text>
                </FormControl>

                <FormControl>
                  <FormLabel>Max Tokens</FormLabel>
                  <NumberInput
                    value={maxTokens}
                    min={1}
                    max={4000}
                    onChange={(_, value) => setMaxTokens(value)}
                  >
                    <NumberInputField />
                  </NumberInput>
                </FormControl>
              </SimpleGrid>

              <Box>
                <Text fontWeight="semibold" mb={3}>
                  Capabilities
                </Text>
                <VStack align="stretch" spacing={3}>
                  {capabilities.length === 0 && (
                    <Text color={mutedText}>No capabilities configured.</Text>
                  )}
                  {capabilities.map((capability) => (
                    <Flex
                      key={capability.id}
                      justify="space-between"
                      align="center"
                      border="1px solid"
                      borderColor={borderColor}
                      borderRadius="md"
                      p={3}
                    >
                      <Box>
                        <Text fontWeight="medium">{capability.name}</Text>
                        <Text fontSize="xs" color={mutedText}>
                          {capability.id}
                        </Text>
                      </Box>
                      <Switch
                        colorScheme="purple"
                        isChecked={capability.enabled}
                        onChange={() => handleCapabilityToggle(capability.id)}
                      />
                    </Flex>
                  ))}
                </VStack>
              </Box>
            </VStack>
          ) : (
            <Flex align="center" justify="center" minH="200px">
              <Text color={mutedText}>Select an agent to configure.</Text>
            </Flex>
          )}
        </Box>
      </Flex>
    </Box>
  );
};

export default AgentConfig;
