// src/pages/Dashboard.js
import React, { useEffect, useMemo, useState } from "react";
import {
  Badge,
  Box,
  Flex,
  Heading,
  SimpleGrid,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  Text,
  useColorModeValue,
} from "@chakra-ui/react";
import { getConversations, getAgents } from "../api";
import ConversationList from "../components/ConversationList";
import MetricsCard from "../components/MetricsCard";

const Dashboard = () => {
  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.700");

  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState(null);

  const [conversations, setConversations] = useState([]);
  const [conversationsLoading, setConversationsLoading] = useState(true);
  const [conversationsError, setConversationsError] = useState(null);

  const [agents, setAgents] = useState([]);
  const [agentsLoading, setAgentsLoading] = useState(true);
  const [agentsError, setAgentsError] = useState(null);

  const [filters, setFilters] = useState({ status: "all", alertLevel: "all" });

  useEffect(() => {
    if (!window.EventSource) {
      setSummaryError("Live analytics are not supported in this browser.");
      setSummaryLoading(false);
      return () => {};
    }

    const source = new EventSource(
      "http://localhost:8080/api/analytics/stream",
    );

    source.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        setSummary(data);
        setSummaryError(null);
        setSummaryLoading(false);
      } catch (error) {
        setSummaryError("Failed to parse analytics stream.");
        setSummaryLoading(false);
      }
    };

    source.onerror = () => {
      setSummaryError("Live analytics connection lost.");
      setSummaryLoading(false);
    };

    return () => {
      source.close();
    };
  }, []);

  useEffect(() => {
    const loadConversations = async () => {
      try {
        setConversationsLoading(true);
        const params = {};
        if (filters.status !== "all") params.status = filters.status;
        if (filters.alertLevel !== "all")
          params.alertLevel = filters.alertLevel;

        const data = await getConversations(params);
        setConversations(data.data || []);
        setConversationsError(null);
      } catch (error) {
        setConversationsError(error?.message || "Failed to load conversations");
      } finally {
        setConversationsLoading(false);
      }
    };

    loadConversations();
  }, [filters]);

  useEffect(() => {
    const loadAgents = async () => {
      try {
        setAgentsLoading(true);
        const data = await getAgents();
        setAgents(data || []);
        setAgentsError(null);
      } catch (error) {
        setAgentsError(error?.message || "Failed to load agents");
      } finally {
        setAgentsLoading(false);
      }
    };

    loadAgents();
  }, []);

  const metrics = useMemo(() => {
    const total = summary?.totalConversations ?? conversations.length;
    const resolved =
      summary?.resolvedConversations ??
      conversations.filter((conv) => conv.status === "resolved").length;
    const resolutionRate =
      summary?.resolutionRate ?? (total ? resolved / total : 0);
    const avgResponseTime = summary?.avgResponseTime ?? 0;
    const active =
      summary?.activeConversations ??
      conversations.filter((conv) => conv.status === "active").length;
    const satisfactionScore =
      summary?.satisfactionScore ??
      (conversations.length
        ? conversations.reduce(
            (sum, conv) => sum + (conv.metrics?.sentiment || 0),
            0,
          ) / conversations.length
        : 0);

    return {
      active,
      avgResponseTime,
      resolutionRate,
      total,
      satisfactionScore,
    };
  }, [summary, conversations]);

  const highAlertConversations = conversations.filter(
    (conv) => conv.alertLevel === "high",
  );

  return (
    <Box>
      <Flex justify="space-between" align="center" mb={6}>
        <Box>
          <Heading size="lg">Agent Supervisor Dashboard</Heading>
          <Text color="gray.500">Monitor and manage AI agent interactions</Text>
        </Box>
      </Flex>

      {summaryError && (
        <Box mb={4} color="red.500">
          {summaryError}
        </Box>
      )}

      <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={4} mb={6}>
        <MetricsCard
          title="Active Conversations"
          value={metrics.active}
          unit="live"
          color="purple"
        />
        <MetricsCard
          title="Avg Response Time"
          value={summaryLoading ? "-" : metrics.avgResponseTime.toFixed(1)}
          unit="sec"
          color="blue"
        />
        <MetricsCard
          title="Customer Satisfaction"
          value={
            summaryLoading
              ? "-"
              : `${Math.round(metrics.satisfactionScore * 100)}`
          }
          unit="%"
          color="green"
        />
        <MetricsCard
          title="Resolution Rate"
          value={
            summaryLoading ? "-" : `${Math.round(metrics.resolutionRate * 100)}`
          }
          unit="%"
          color="red"
        />
      </SimpleGrid>

      <Tabs variant="enclosed" colorScheme="brand" isLazy>
        <TabList>
          <Tab>All Conversations</Tab>
          <Tab>
            Needs Attention
            {highAlertConversations.length > 0 && (
              <Badge ml={2} colorScheme="red" borderRadius="full">
                {highAlertConversations.length}
              </Badge>
            )}
          </Tab>
          <Tab>Agent Performance</Tab>
        </TabList>

        <TabPanels>
          <TabPanel px={0}>
            <ConversationList
              conversations={conversations}
              loading={conversationsLoading}
              error={conversationsError}
              filters={filters}
              onFilterChange={(next) =>
                setFilters((prev) => ({ ...prev, ...next }))
              }
            />
          </TabPanel>

          <TabPanel px={0}>
            <ConversationList
              conversations={highAlertConversations}
              loading={conversationsLoading}
              error={conversationsError}
              filters={filters}
              onFilterChange={(next) =>
                setFilters((prev) => ({ ...prev, ...next }))
              }
            />
          </TabPanel>

          <TabPanel px={0}>
            {agentsError && (
              <Box mb={4} color="red.500">
                {agentsError}
              </Box>
            )}
            <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={6}>
              {agentsLoading && (
                <Box
                  bg={cardBg}
                  borderRadius="lg"
                  border="1px solid"
                  borderColor={borderColor}
                  p={6}
                >
                  <Text color="gray.500">Loading agents...</Text>
                </Box>
              )}
              {!agentsLoading &&
                agents.map((agent) => (
                  <Box
                    key={agent.id}
                    bg={cardBg}
                    p={5}
                    borderRadius="lg"
                    border="1px solid"
                    borderColor={borderColor}
                  >
                    <Flex justify="space-between" align="center" mb={4}>
                      <Flex align="center" gap={3}>
                        <Box
                          w={3}
                          h={3}
                          borderRadius="full"
                          bg={
                            agent.status === "active" ? "green.400" : "gray.400"
                          }
                        />
                        <Heading size="md">{agent.name}</Heading>
                      </Flex>
                      <Text fontSize="sm" color="gray.500">
                        {agent.model}
                      </Text>
                    </Flex>

                    <SimpleGrid columns={2} spacing={4}>
                      <Box>
                        <Text color="gray.500" fontSize="sm">
                          Conversations
                        </Text>
                        <Text fontWeight="bold" fontSize="xl">
                          {agent.metrics?.conversations || 0}
                        </Text>
                      </Box>
                      <Box>
                        <Text color="gray.500" fontSize="sm">
                          Avg Response Time
                        </Text>
                        <Text fontWeight="bold" fontSize="xl">
                          {agent.metrics?.avgResponseTime || 0}s
                        </Text>
                      </Box>
                      <Box>
                        <Text color="gray.500" fontSize="sm">
                          Satisfaction
                        </Text>
                        <Text fontWeight="bold" fontSize="xl">
                          {agent.metrics?.satisfaction
                            ? `${Math.round(agent.metrics.satisfaction * 100)}%`
                            : "N/A"}
                        </Text>
                      </Box>
                      <Box>
                        <Text color="gray.500" fontSize="sm">
                          Escalation Rate
                        </Text>
                        <Text fontWeight="bold" fontSize="xl">
                          {agent.metrics?.escalationRate
                            ? `${Math.round(agent.metrics.escalationRate * 100)}%`
                            : "N/A"}
                        </Text>
                      </Box>
                    </SimpleGrid>
                  </Box>
                ))}
            </SimpleGrid>
          </TabPanel>
        </TabPanels>
      </Tabs>
    </Box>
  );
};

export default Dashboard;
