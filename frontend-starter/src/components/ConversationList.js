// src/components/ConversationList.js
import React from "react";
import {
  Badge,
  Box,
  Flex,
  Select,
  Spinner,
  Table,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr,
  useColorModeValue,
} from "@chakra-ui/react";
import { useNavigate } from "react-router-dom";
import { timeAgo } from "../utils/dateUtils";

const statusColorMap = {
  active: "green",
  waiting: "yellow",
  escalated: "red",
  resolved: "gray",
};

const ConversationList = ({
  conversations,
  loading,
  error,
  filters = { status: "all", alertLevel: "all" },
  onFilterChange = () => {},
}) => {
  const navigate = useNavigate();
  const bg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.700");
  const hoverBg = useColorModeValue("gray.50", "gray.700");

  const handleConversationClick = (id) => {
    navigate(`/conversation/${id}`);
  };

  return (
    <Box
      bg={bg}
      borderRadius="xl"
      boxShadow="sm"
      border="1px solid"
      borderColor={borderColor}
    >
      <Flex
        p={4}
        gap={3}
        justify="space-between"
        align={{ base: "flex-start", md: "center" }}
        flexDirection={{ base: "column", md: "row" }}
      >
        <Text fontWeight="semibold">Conversations</Text>
        <Flex gap={3} w={{ base: "100%", md: "auto" }}>
          <Select
            size="sm"
            value={filters.status}
            onChange={(e) => onFilterChange({ status: e.target.value })}
            bg={bg}
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="waiting">Waiting</option>
            <option value="resolved">Resolved</option>
            <option value="escalated">Escalated</option>
          </Select>
          <Select
            size="sm"
            value={filters.alertLevel}
            onChange={(e) => onFilterChange({ alertLevel: e.target.value })}
            bg={bg}
          >
            <option value="all">All Alert Levels</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </Select>
        </Flex>
      </Flex>

      {loading && (
        <Flex justify="center" py={6}>
          <Spinner />
        </Flex>
      )}

      {error && !loading && (
        <Box px={4} pb={4} color="red.500">
          Error loading conversations: {error}
        </Box>
      )}

      {!loading && !error && (
        <Box overflowX="auto">
          <Table variant="simple">
            <Thead>
              <Tr>
                <Th>Name</Th>
                <Th>Message</Th>
                <Th>Status</Th>
                <Th>Alert</Th>
                <Th>Time</Th>
              </Tr>
            </Thead>
            <Tbody>
              {conversations.length === 0 ? (
                <Tr>
                  <Td colSpan={5} py={8} textAlign="center" color="gray.500">
                    No conversations match your filters
                  </Td>
                </Tr>
              ) : (
                conversations.map((conversation) => {
                  const lastMessage =
                    conversation.messages?.[conversation.messages.length - 1];
                  return (
                    <Tr
                      key={conversation.id}
                      _hover={{ bg: hoverBg, cursor: "pointer" }}
                      onClick={() => handleConversationClick(conversation.id)}
                    >
                      <Td fontWeight="medium">
                        {conversation.customer?.name || "Unknown"}
                      </Td>
                      <Td color="gray.500" maxW="360px" isTruncated>
                        {lastMessage?.text || "No messages yet"}
                      </Td>
                      <Td>
                        <Badge
                          colorScheme={
                            statusColorMap[conversation.status] || "gray"
                          }
                        >
                          {conversation.status}
                        </Badge>
                      </Td>
                      <Td>
                        <Badge
                          colorScheme={
                            conversation.alertLevel === "high"
                              ? "red"
                              : conversation.alertLevel === "medium"
                                ? "yellow"
                                : "gray"
                          }
                        >
                          {conversation.alertLevel || "low"}
                        </Badge>
                      </Td>
                      <Td color="gray.500">
                        {conversation.startTime
                          ? timeAgo(new Date(conversation.startTime))
                          : "-"}
                      </Td>
                    </Tr>
                  );
                })
              )}
            </Tbody>
          </Table>
        </Box>
      )}
    </Box>
  );
};

export default ConversationList;
